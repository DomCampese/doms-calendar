import { applyD1Migrations, createExecutionContext, reset, waitOnExecutionContext } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import type { D1Migration } from '@cloudflare/vitest-plugin'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CalendarEvent, Proposal, Role } from '../shared/events'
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

async function call(method: string, path: string, options: { token?: string; body?: unknown; ip?: string; env?: Env } = {}) {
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
  const response = await call('POST', 'login', { body: { password } })
  return (await response.json<{ token: string }>()).token
}

const calendar = async (token: string) => (await call('GET', 'calendar', { token })).json<Calendar>()

it('refuses requests without a valid token', async () => {
  expect((await call('GET', 'calendar')).status).toBe(401)
  const token = await logIn('test-view')
  expect((await call('GET', 'calendar', { token: token.replace('viewer', 'admin') })).status).toBe(401)
})

it('ends sessions when their password changes', async () => {
  const token = await logIn('test-view')
  const changed = { ...env, VIEW_PASSWORD: 'new' }
  expect((await call('GET', 'calendar', { token, env: changed })).status).toBe(401)
})

it('never accepts an empty password', async () => {
  const unset = { ...env, ADMIN_PASSWORD: '' }
  expect((await call('POST', 'login', { body: { password: '' }, env: unset })).status).toBe(401)
})

it('sends friends a busy event without its details', async () => {
  const admin = await logIn('test-admin')
  expect((await call('POST', 'events', { token: admin, body: trip })).status).toBe(200)
  const response = await call('GET', 'calendar', { token: await logIn('test-view') })
  const text = await response.text()
  for (const secret of ['Surprise', 'Sam', 'Anchor', 'Alex', '"out"']) expect(text).not.toContain(secret)
  expect(JSON.parse(text).events[0]).toMatchObject({ title: 'Busy', kind: 'busy', startTime: '19:00' })
  expect((await calendar(admin)).events[0]).toMatchObject(trip)
})

it('lets only the admin change events', async () => {
  const admin = await logIn('test-admin')
  const viewer = await logIn('test-view')
  const { id } = await (await call('POST', 'events', { token: admin, body: trip })).json<CalendarEvent>()
  expect((await call('POST', 'events', { token: viewer, body: trip })).status).toBe(403)
  expect((await call('PUT', `events/${id}`, { token: viewer, body: trip })).status).toBe(403)
  expect((await call('DELETE', `events/${id}`, { token: viewer })).status).toBe(403)

  await call('PUT', `events/${id}`, { token: admin, body: { ...trip, title: 'Dinner', busy: false } })
  expect((await calendar(viewer)).events[0]).toMatchObject({ title: 'Dinner', people: 'Sam' })
  await call('DELETE', `events/${id}`, { token: admin })
  expect((await calendar(admin)).events).toEqual([])
})

it('emails a proposal and approves it once', async () => {
  const admin = await logIn('test-admin')
  const viewer = await logIn('test-view')
  await call('POST', 'events', { token: admin, body: trip })
  const proposal = { ...trip, title: 'Gig', proposer: 'Ruth', startTime: '20:00' }
  const proposed = await call('POST', 'proposals', { token: viewer, body: proposal })
  expect(proposed.status).toBe(200)
  expect(await proposed.text()).toBe('{}')

  const email = JSON.parse(String(resend.mock.calls[0][1]?.body))
  expect(email).toMatchObject({ to: ['dom@example.com'], subject: 'Ruth proposed: Gig' })
  expect(email.text).toContain('Surprise party (Fri, Jan 8, 7pm to 10pm)')

  expect((await calendar(viewer)).proposals).toEqual([])
  const { proposals } = await calendar(admin)
  expect(proposals).toHaveLength(1)
  const path = `proposals/${proposals[0].id}/approve`
  expect((await call('POST', path, { token: viewer, body: proposal })).status).toBe(403)
  expect((await call('POST', path, { token: admin, body: proposal })).status).toBe(200)
  expect((await call('POST', path, { token: admin, body: proposal })).status).toBe(409)
  const after = await calendar(admin)
  expect(after.events.map((e) => e.title)).toEqual(['Surprise party', 'Gig'])
  expect(after.proposals).toEqual([])
})

it('keeps a proposal when the email fails, and declines it', async () => {
  resend.mockRejectedValue(new Error('down'))
  const admin = await logIn('test-admin')
  expect((await call('POST', 'proposals', { token: admin, body: { ...trip, proposer: 'Ruth' } })).status).toBe(200)
  const [proposal] = (await calendar(admin)).proposals
  expect((await call('POST', `proposals/${proposal.id}/decline`, { token: admin })).status).toBe(200)
  const after = await calendar(admin)
  expect([after.events, after.proposals]).toEqual([[], []])
})

it('limits wrong passwords per address, and good ones do not reset the count', async () => {
  const attempt = (password: string, ip: string) => call('POST', 'login', { body: { password }, ip })
  for (let i = 0; i < 10; i++) {
    expect((await attempt('wrong', `2001:db8::${i}`)).status).toBe(401)
    if (i < 9) expect((await attempt('test-view', '2001:db8::1')).status).toBe(200)
  }
  expect((await attempt('test-admin', '2001:db8::99')).status).toBe(429)
  expect((await attempt('test-admin', '192.0.2.9')).status).toBe(200)
})

it('refuses oversized bodies', async () => {
  const body = { password: 'x'.repeat(20_000) }
  expect((await call('POST', 'login', { body })).status).toBe(413)
})
