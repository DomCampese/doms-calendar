import { applyD1Migrations, createExecutionContext, reset, waitOnExecutionContext } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import type { D1Migration } from '@cloudflare/vitest-plugin'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Report } from '../shared/analytics'
import type { CalendarEvent, Idea, Proposal, Role } from '../shared/events'
import worker from '../worker/index'

interface Calendar {
  role: Role
  events: CalendarEvent[]
  proposals: Proposal[]
}

const trip = {
  title: 'Surprise party',
  kind: 'out',
  startDate: '2027-01-08',
  endDate: '2027-01-08',
  startTime: '19:00',
  endTime: '22:00',
  people: 'Sam',
  place: 'The Anchor',
  notes: 'Do not tell Alex',
  tentative: true,
  busy: true,
}

const resend = vi.fn<typeof fetch>()

beforeEach(async () => {
  const { TEST_MIGRATIONS } = env as unknown as { TEST_MIGRATIONS: D1Migration[] }
  await applyD1Migrations(env.DB, TEST_MIGRATIONS)
  resend.mockReset().mockImplementation(async () => Response.json({ id: 'sent' }))
  vi.stubGlobal('fetch', resend)
})

afterEach(async () => {
  vi.unstubAllGlobals()
  await reset()
})

async function makeRequest(method: string, path: string, options: { token?: string; body?: unknown; ip?: string; env?: Env } = {}) {
  const ctx = createExecutionContext()
  const response = await worker.fetch(
    new Request<unknown, IncomingRequestCfProperties>(`https://api.test/api/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${options.token ?? ''}`,
        'CF-Connecting-IP': options.ip ?? '192.0.2.1',
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
    options.env ?? env,
    ctx,
  )
  await waitOnExecutionContext(ctx)
  return response
}

async function logIn(password: string) {
  const response = await makeRequest('POST', 'login', { body: { password } })
  return (await response.json<{ token: string }>()).token
}

const calendar = async (token: string) => (await makeRequest('GET', 'calendar', { token })).json<Calendar>()

it('refuses requests without a valid token', async () => {
  expect((await makeRequest('GET', 'calendar')).status).toBe(401)
  const [header, payload, signature] = (await logIn('test-view')).split('.')
  const encode = (part: unknown) => btoa(JSON.stringify(part)).replace(/=+$/, '')
  const claims = JSON.parse(atob(payload))
  expect(claims.role).toBe('viewer')
  const forged = [
    [header, encode({ ...claims, role: 'admin' }), signature],
    [header, encode({ ...claims, exp: claims.exp + 1 }), signature],
    [encode({ alg: 'none', typ: 'JWT' }), encode({ ...claims, role: 'admin' }), ''],
    ['viewer', '1', 'x'],
  ]
  for (const parts of forged) {
    expect((await makeRequest('GET', 'calendar', { token: parts.join('.') })).status).toBe(401)
  }
})

it('ends sessions when their password or the secret changes', async () => {
  const token = await logIn('test-view')
  for (const changed of [{ VIEW_PASSWORD: 'new' }, { JWT_SECRET: 'new' }]) {
    expect((await makeRequest('GET', 'calendar', { token, env: { ...env, ...changed } })).status).toBe(401)
  }
})

it('ends a session after 180 days', async () => {
  const token = await logIn('test-view')
  const now = Date.now()
  const clock = vi.spyOn(Date, 'now')
  clock.mockReturnValue(now + 179 * 86_400_000)
  expect((await makeRequest('GET', 'calendar', { token })).status).toBe(200)
  clock.mockReturnValue(now + 181 * 86_400_000)
  expect((await makeRequest('GET', 'calendar', { token })).status).toBe(401)
  clock.mockRestore()
})

it('lets the site read every answer, also errors, and caches none', async () => {
  const token = await logIn('test-view')
  const answers = [
    [200, await makeRequest('GET', 'calendar', { token })],
    [401, await makeRequest('GET', 'calendar')],
    [404, await makeRequest('GET', 'nothing', { token })],
    [413, await makeRequest('POST', 'login', { body: 'x'.repeat(20_000) })],
    [500, await makeRequest('GET', 'calendar', { token, env: { ...env, DB: undefined as unknown as D1Database } })],
  ] as const
  for (const [status, { status: actual, headers }] of answers) {
    expect(headers.get('Access-Control-Allow-Origin'), String(status)).toBe(env.SITE_ORIGIN)
    expect([actual, headers.get('Cache-Control')]).toEqual([status, 'no-store'])
  }
  const preflight = await makeRequest('OPTIONS', 'events/1')
  expect(preflight.status).toBe(204)
  expect(preflight.headers.get('Access-Control-Allow-Methods')).toBe('GET,POST,PUT,DELETE')
  expect(preflight.headers.get('Access-Control-Allow-Headers')).toBe('Authorization,Content-Type')
})

it('never accepts an empty password', async () => {
  const unset = { ...env, ADMIN_PASSWORD: '' }
  expect((await makeRequest('POST', 'login', { body: { password: '' }, env: unset })).status).toBe(401)
})

it('sends friends a busy event without its details', async () => {
  const admin = await logIn('test-admin')
  expect((await makeRequest('POST', 'events', { token: admin, body: trip })).status).toBe(200)
  const response = await makeRequest('GET', 'calendar', { token: await logIn('test-view') })
  const text = await response.text()
  for (const secret of ['Surprise', 'Sam', 'Anchor', 'Alex', '"out"']) expect(text).not.toContain(secret)
  expect(JSON.parse(text).events[0]).toMatchObject({ title: 'Busy', kind: 'busy', startTime: '19:00' })
  expect((await calendar(admin)).events[0]).toMatchObject(trip)
})

it('lets only the admin change events', async () => {
  const admin = await logIn('test-admin')
  const viewer = await logIn('test-view')
  const { id } = await (await makeRequest('POST', 'events', { token: admin, body: trip })).json<CalendarEvent>()
  expect((await makeRequest('POST', 'events', { token: viewer, body: trip })).status).toBe(403)
  expect((await makeRequest('PUT', `events/${id}`, { token: viewer, body: trip })).status).toBe(403)
  expect((await makeRequest('DELETE', `events/${id}`, { token: viewer })).status).toBe(403)

  await makeRequest('PUT', `events/${id}`, { token: admin, body: { ...trip, title: 'Dinner', busy: false } })
  expect((await calendar(viewer)).events[0]).toMatchObject({ title: 'Dinner', people: 'Sam' })
  await makeRequest('DELETE', `events/${id}`, { token: admin })
  expect((await calendar(admin)).events).toEqual([])
})

it('emails a proposal and approves it once', async () => {
  const admin = await logIn('test-admin')
  const viewer = await logIn('test-view')
  await makeRequest('POST', 'events', { token: admin, body: trip })
  const proposal = { ...trip, title: 'Gig', proposer: 'Ruth', startTime: '20:00' }
  const proposed = await makeRequest('POST', 'proposals', { token: viewer, body: proposal })
  expect(proposed.status).toBe(200)
  expect(await proposed.text()).toBe('{}')

  const email = JSON.parse(String(resend.mock.calls[0][1]?.body))
  expect(email).toMatchObject({ to: ['dom@example.com'], subject: 'Ruth proposed: Gig' })
  expect(email.text).toContain('Surprise party (Fri, Jan 8, 7pm to 10pm)')

  expect((await calendar(viewer)).proposals).toEqual([])
  const { proposals } = await calendar(admin)
  expect(proposals).toHaveLength(1)
  const path = `proposals/${proposals[0].id}/approve`
  expect((await makeRequest('POST', path, { token: viewer, body: proposal })).status).toBe(403)
  expect((await makeRequest('POST', path, { token: admin, body: proposal })).status).toBe(200)
  expect((await makeRequest('POST', path, { token: admin, body: proposal })).status).toBe(409)
  const after = await calendar(admin)
  expect(after.events.map((e) => [e.title, e.proposer])).toEqual([['Surprise party', ''], ['Gig', 'Ruth']])
  expect(after.proposals).toEqual([])
})

it('shows friends who suggested a plan, also after an edit', async () => {
  const admin = await logIn('test-admin')
  const viewer = await logIn('test-view')
  const plan = { ...trip, busy: false }
  await makeRequest('POST', 'proposals', { token: viewer, body: { ...plan, proposer: 'Ruth' } })
  await makeRequest('POST', `proposals/${(await calendar(admin)).proposals[0].id}/approve`, { token: admin, body: plan })
  const [{ id, proposer }] = (await calendar(viewer)).events
  expect(proposer).toBe('Ruth')
  await makeRequest('PUT', `events/${id}`, { token: admin, body: { ...plan, title: 'Dinner' } })
  expect((await calendar(viewer)).events[0]).toMatchObject({ title: 'Dinner', proposer: 'Ruth' })
})

it('counts one vote per device, and forgets them with the plan', async () => {
  const [admin, friend] = [await logIn('test-admin'), await logIn('test-view')]
  const add = async (busy: boolean) =>
    (await (await makeRequest('POST', 'events', { token: admin, body: { ...trip, busy } })).json<CalendarEvent>()).id
  const [open, hidden] = [await add(false), await add(true)]
  const vote = (id: string, deviceId: string, value: unknown = 1, token = friend) =>
    makeRequest('PUT', `events/${id}/vote`, { token, body: { deviceId, vote: value } })
  const likesAfter = async (...args: Parameters<typeof vote>) => (await (await vote(...args)).json<{ likes: number }>()).likes
  const [one, two] = [crypto.randomUUID(), crypto.randomUUID()]

  expect(await likesAfter(open, one)).toBe(1)
  expect(await likesAfter(open, one)).toBe(1)
  expect(await likesAfter(open, two, 1, admin)).toBe(2)
  expect((await calendar(friend)).events.map((e) => e.likes).sort()).toEqual([0, 2])
  expect(await likesAfter(open, two, -1)).toBe(0)
  expect(await likesAfter(open, one, -1)).toBe(-2)
  expect((await calendar(friend)).events.find((e) => e.id === open)?.likes).toBe(-2)
  expect(await likesAfter(open, one, 0)).toBe(-1)
  expect(await likesAfter(open, one, 0)).toBe(-1)

  expect((await vote(hidden, one)).status).toBe(404)
  expect((await vote('gone', one)).status).toBe(404)
  expect((await vote(open, 'x')).status).toBe(400)
  for (const value of [2, '1', true, null]) expect((await vote(open, one, value)).status).toBe(400)
  expect((await vote(open, one, 1, '')).status).toBe(401)
  await makeRequest('PUT', `events/${open}`, { token: admin, body: { ...trip, busy: false, title: 'Dinner' } })
  expect((await calendar(friend)).events.find((e) => e.id === open)?.likes).toBe(-1)
  await makeRequest('PUT', `events/${open}`, { token: admin, body: trip })
  expect((await calendar(friend)).events.map((e) => e.likes)).toEqual([0, 0])
  await makeRequest('DELETE', `events/${open}`, { token: admin })
  expect((await env.DB.prepare('SELECT * FROM votes').all()).results).toEqual([])
})

it('still takes likes from pages opened before dislikes', async () => {
  const token = await logIn('test-admin')
  const { id } = await (await makeRequest('POST', 'events', { token, body: { ...trip, busy: false } })).json<CalendarEvent>()
  const like = (liked: boolean) =>
    makeRequest('PUT', `events/${id}/like`, { token, body: { deviceId: '00000000-0000-4000-8000-000000000001', liked } })
  expect(await (await like(true)).json()).toEqual({ likes: 1 })
  expect(await (await like(false)).json()).toEqual({ likes: 0 })
})

it('keeps a plan private and tentative when the friend asks', async () => {
  const admin = await logIn('test-admin')
  const viewer = await logIn('test-view')
  await makeRequest('POST', 'proposals', { token: viewer, body: { ...trip, proposer: 'Ruth', email: 'ruth@example.com' } })
  const asked = JSON.parse(String(resend.mock.calls[0][1]?.body)).text
  expect(asked).toContain('It is tentative.')
  expect(asked).toContain('Private: they asked')
  const [proposal] = (await calendar(admin)).proposals
  expect(proposal).toMatchObject({ title: trip.title, tentative: true, busy: true })

  await makeRequest('POST', `proposals/${proposal.id}/approve`, { token: admin, body: proposal })
  expect(JSON.parse(String(resend.mock.calls[1][1]?.body)).text).toContain('shows on the calendar as "Busy"')
  expect((await calendar(admin)).events[0]).toMatchObject({ title: trip.title, tentative: true, busy: true })
  const seen = await (await makeRequest('GET', 'calendar', { token: viewer })).text()
  for (const secret of ['Surprise', 'Sam', 'Anchor', 'Alex', 'Ruth']) expect(seen).not.toContain(secret)
})

it('keeps a proposal when the email fails, and declines it', async () => {
  resend.mockRejectedValue(new Error('down'))
  const admin = await logIn('test-admin')
  expect((await makeRequest('POST', 'proposals', { token: admin, body: { ...trip, proposer: 'Ruth' } })).status).toBe(200)
  const [proposal] = (await calendar(admin)).proposals
  expect((await makeRequest('POST', `proposals/${proposal.id}/decline`, { token: admin, body: { reason: '' } })).status).toBe(200)
  const after = await calendar(admin)
  expect([after.events, after.proposals]).toEqual([[], []])
})

it('emails the friend once when their plan is accepted, and forgets the address', async () => {
  const admin = await logIn('test-admin')
  const viewer = await logIn('test-view')
  const plan = { ...trip, title: 'Gig', people: '', busy: false, tentative: false }
  await makeRequest('POST', 'proposals', { token: viewer, body: { ...plan, proposer: 'Ruth', email: 'ruth@example.com' } })
  const asked = JSON.parse(String(resend.mock.calls[0][1]?.body)).text
  expect(asked).toMatch(/^Ruth proposed "Gig"\.\n\nWhen: .+\nWhere: The Anchor\nNote: .+\n\nIt does not overlap/)
  expect(await (await makeRequest('GET', 'calendar', { token: viewer })).text()).not.toContain('ruth@example.com')
  const [proposal] = (await calendar(admin)).proposals
  expect(proposal.email).toBe('ruth@example.com')

  resend.mockClear()
  const path = `proposals/${proposal.id}/approve`
  await makeRequest('POST', path, { token: admin, body: { ...plan, startTime: '20:00' } })
  await makeRequest('POST', path, { token: admin, body: plan })
  expect(resend).toHaveBeenCalledTimes(1)
  const email = JSON.parse(String(resend.mock.calls[0][1]?.body))
  expect(email).toMatchObject({
    from: "Dom's Calendar <calendar@example.com>",
    to: ['ruth@example.com'],
    subject: 'Dom accepted: Gig',
  })
  expect(email.text).toContain('When: Fri, Jan 8, 8pm to 10pm\nWhere: The Anchor\n\nSee')
  expect(email.text).not.toContain('dom@example.com')
  expect((await env.DB.prepare('SELECT email FROM proposals').all()).results).toEqual([{ email: null }])
})

it('emails the friend the reason for a decline, and forgets the address', async () => {
  const admin = await logIn('test-admin')
  await makeRequest('POST', 'proposals', { token: admin, body: { ...trip, proposer: 'Ruth', email: 'ruth@example.com' } })
  resend.mockClear()
  await makeRequest('POST', `proposals/${(await calendar(admin)).proposals[0].id}/decline`, {
    token: admin,
    body: { reason: 'Out of town' },
  })
  expect(resend).toHaveBeenCalledTimes(1)
  const email = JSON.parse(String(resend.mock.calls[0][1]?.body))
  expect(email).toMatchObject({ to: ['ruth@example.com'], subject: 'Dom declined: Surprise party' })
  expect(email.text).toContain('Reason: Out of town')
  expect(email.text).not.toContain('dom@example.com')
  expect((await env.DB.prepare('SELECT email FROM proposals').all()).results).toEqual([{ email: null }])
})

it('sends no email when a friend leaves the address out', async () => {
  const admin = await logIn('test-admin')
  await makeRequest('POST', 'proposals', { token: admin, body: { ...trip, proposer: 'Ruth', email: '' } })
  resend.mockClear()
  const [proposal] = (await calendar(admin)).proposals
  expect((await makeRequest('POST', `proposals/${proposal.id}/approve`, { token: admin, body: trip })).status).toBe(200)
  expect(resend).not.toHaveBeenCalled()
})

it('logs a failed email without the address', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const admin = await logIn('test-admin')
  await makeRequest('POST', 'proposals', { token: admin, body: { ...trip, proposer: 'Ruth', email: 'ruth@example.com' } })
  resend.mockImplementation(async () => new Response('ruth@example.com is not allowed', { status: 403 }))
  const [proposal] = (await calendar(admin)).proposals
  await makeRequest('POST', `proposals/${proposal.id}/decline`, { token: admin, body: { reason: 'Away' } })
  expect(log.mock.calls).toEqual([[expect.stringContaining('Resend said: (address) is not allowed')]])
  log.mockRestore()
})

it('refuses anything but one plain address', async () => {
  const token = await logIn('test-view')
  for (const email of ['ruth', 'a@b.co, c@d.co', 'Ruth <a@b.co>', 'a@b']) {
    expect((await makeRequest('POST', 'proposals', { token, body: { ...trip, proposer: 'Ruth', email } })).status).toBe(400)
  }
})

it('stores no address until a sender is set', async () => {
  const admin = await logIn('test-admin')
  const unset = { ...env, EMAIL_FROM: '' }
  const body = { ...trip, proposer: 'Ruth', email: 'ruth@example.com' }
  expect((await makeRequest('POST', 'proposals', { token: admin, body, env: unset })).status).toBe(200)
  expect((await calendar(admin)).proposals[0].email).toBeNull()
})

it('limits wrong passwords per address, and good ones do not reset the count', async () => {
  const attempt = (password: string, ip: string) => makeRequest('POST', 'login', { body: { password }, ip })
  for (let i = 0; i < 10; i++) {
    expect((await attempt('wrong', `2001:db8::${i}`)).status).toBe(401)
    if (i < 9) expect((await attempt('test-view', '2001:db8::1')).status).toBe(200)
  }
  expect((await attempt('test-admin', '2001:db8::99')).status).toBe(429)
  expect((await attempt('test-admin', '192.0.2.9')).status).toBe(200)
})

it('refuses oversized bodies', async () => {
  const body = { password: 'x'.repeat(20_000) }
  expect((await makeRequest('POST', 'login', { body })).status).toBe(413)
})

it('takes ideas from friends, and only the admin can read and delete them', async () => {
  const [friend, admin] = [await logIn('test-view'), await logIn('test-admin')]
  await makeRequest('POST', 'ideas', { token: friend, body: { proposer: 'Rita', idea: ' Dark mode\nplease ' } })
  await makeRequest('POST', 'ideas', { token: friend, body: { proposer: 'Joe', idea: 'Photos' } })
  const read = async () => (await makeRequest('GET', 'ideas', { token: admin })).json<Idea[]>()

  expect((await makeRequest('GET', 'ideas', { token: friend })).status).toBe(403)
  const list = await read()
  expect(list.map(({ name, text }) => [name, text]).sort()).toEqual([['Joe', 'Photos'], ['Rita', 'Dark mode\nplease']])

  const { id } = list.find((idea) => idea.text === 'Photos')!
  expect((await makeRequest('DELETE', `ideas/${id}`, { token: friend })).status).toBe(403)
  expect(await read()).toHaveLength(2)
  await makeRequest('DELETE', `ideas/${id}`, { token: admin })
  expect((await read()).map((idea) => idea.text)).toEqual(['Dark mode\nplease'])
})

it('refuses an idea that is empty, too long, without a name, or without the password', async () => {
  const token = await logIn('test-view')
  expect((await makeRequest('POST', 'ideas', { token, body: { proposer: 'Rita', idea: ' ' } })).status).toBe(400)
  expect((await makeRequest('POST', 'ideas', { token, body: { proposer: 'Rita', idea: 'x'.repeat(1001) } })).status).toBe(400)
  expect((await makeRequest('POST', 'ideas', { token, body: { idea: 'Photos' } })).status).toBe(400)
  expect((await makeRequest('POST', 'ideas', { body: { proposer: 'Rita', idea: 'Photos' } })).status).toBe(401)
})

const DEVICE = '00000000-0000-4000-8000-00000000000'
const view = (detail: string, device = 1) =>
  makeRequest('POST', 'analytics', { body: { name: 'page-view', detail, deviceId: DEVICE + device } })
const readReport = async (token: string, from: string, utcOffsetMinutes = 0) =>
  (await makeRequest('GET', `analytics?from=${from}&utcOffsetMinutes=${utcOffsetMinutes}`, { token })).json<Report>()

it('counts page views without a password, and a repeat within half an hour once', async () => {
  const admin = await logIn('test-admin')
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() })
  const today = new Date().toISOString().slice(0, 10)
  for (const [detail, device] of [['calendar', 1], ['calendar', 1], ['about', 1], ['calendar', 2]] as const) {
    expect((await view(detail, device)).status).toBe(200)
  }
  const early = (await readReport(admin, today))['page-view']
  expect([early.total, early.visitors]).toEqual([3, 2])
  expect(early.details).toEqual({ calendar: { total: 2, visitors: 2 }, about: { total: 1, visitors: 1 } })
  expect(early.days).toEqual({ [today]: { total: 3, visitors: 2 } })

  vi.setSystemTime(Date.now() + 31 * 60_000)
  await view('calendar')
  expect((await readReport(admin, today))['page-view'].total).toBe(4)
  vi.useRealTimers()
})

it('counts every action, even right after the same one', async () => {
  const like = { name: 'action', detail: 'like', deviceId: DEVICE + 1 }
  for (let i = 0; i < 2; i++) await makeRequest('POST', 'analytics', { body: like })
  const today = new Date().toISOString().slice(0, 10)
  const { action } = await readReport(await logIn('test-admin'), today)
  expect(action.details).toEqual({ like: { total: 2, visitors: 1 } })
})

it('starts days at midnight where the admin is, and leaves out days before the first', async () => {
  const admin = await logIn('test-admin')
  const insert = env.DB.prepare("INSERT INTO analytics VALUES (?, 'page-view', 'calendar', ?)")
  await env.DB.batch([insert.bind('2026-12-29T03:00:00.000Z', 'a'), insert.bind('2026-12-29T06:00:00.000Z', 'b')])
  expect(Object.keys((await readReport(admin, '2026-12-01'))['page-view'].days)).toEqual(['2026-12-29'])
  expect(Object.keys((await readReport(admin, '2026-12-01', -300))['page-view'].days)).toEqual(['2026-12-28', '2026-12-29'])
  expect((await readReport(admin, '2026-12-29', -300))['page-view'].total).toBe(1)
})

it('deletes views after a year', async () => {
  await env.DB.exec("INSERT INTO analytics VALUES ('2020-01-01T00:00:00.000Z', 'page-view', 'calendar', 'a')")
  await view('about')
  expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM analytics').first('n')).toBe(1)
})

it('counts only what is listed, and shows the counts only to the admin', async () => {
  for (const body of [
    { name: 'page-view', detail: 'nowhere', deviceId: DEVICE + 1 },
    { name: 'constructor', detail: 'name', deviceId: DEVICE + 1 },
    { name: 'page-view', detail: 'about', deviceId: 'me' },
  ]) {
    expect((await makeRequest('POST', 'analytics', { body })).status).toBe(400)
  }
  const path = 'analytics?from=2026-12-01&utcOffsetMinutes=0'
  expect((await makeRequest('GET', path)).status).toBe(401)
  expect((await makeRequest('GET', path, { token: await logIn('test-view') })).status).toBe(403)
  const admin = await logIn('test-admin')
  for (const query of ['', '?from=2026-12-01', '?from=soon&utcOffsetMinutes=0', '?from=2026-12-01&utcOffsetMinutes=9999']) {
    expect((await makeRequest('GET', `analytics${query}`, { token: admin })).status, query).toBe(400)
  }
})
