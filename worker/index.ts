import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import {
  asFields,
  hideDetails,
  InvalidInput,
  readEmail,
  readEvent,
  readText,
  type Vote,
} from '../shared/events'
import { isTracked } from '../shared/analytics'
import { isDate } from '../shared/dates'
import { report, track } from './analytics'
import { adminOnly, createToken, roleForPassword, signedIn, type AppEnv } from './auth'
import { acceptedEmail, canEmailFriends, declinedEmail, proposalEmail, sendEmail } from './email'
import { takeHit } from './rateLimit'
import * as store from './store'

const MAX_BODY_BYTES = 16_384
const WRONG_PASSWORDS = { limit: 10, windowMinutes: 15 }
const PROPOSALS = { limit: 10, windowMinutes: 60 }
const IDEAS = { limit: 10, windowMinutes: 60 }
const VOTES = { limit: 100, windowMinutes: 60 }
const ANALYTICS = { limit: 300, windowMinutes: 60 }

const MAX_UTC_OFFSET_MINUTES = 14 * 60

/** The random id a browser votes on plans with, and is counted by. */
const DEVICE_ID = /^[\da-f-]{36}$/
const isDeviceId = (value: unknown): value is string => typeof value === 'string' && DEVICE_ID.test(value)

const alreadyAnswered = () => new HTTPException(409, { message: 'That proposal was already answered.' })

async function readBody(c: Context<AppEnv>) {
  const body = await c.req.json().catch(() => {
    throw new InvalidInput('The request is not valid JSON.')
  })
  return asFields(body)
}

const isVote = (value: unknown): value is Vote => value === 1 || value === -1 || value === 0

async function castVote(c: Context<AppEnv>, deviceId: string, vote: Vote) {
  await takeHit(c.req.raw, c.env.DB, 'vote', VOTES.limit, VOTES.windowMinutes)
  const likes = await store.voteOnEvent(c.env.DB, c.req.param('id')!, deviceId, vote)
  if (likes === null) throw new HTTPException(404, { message: 'That plan is no longer here.' })
  return { likes }
}

const app = new Hono<AppEnv>().basePath('/api')

app.onError((error, c) => {
  if (error instanceof InvalidInput) return c.json({ error: error.message }, 400)
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status)
  console.error(JSON.stringify({ message: 'request failed', error: String(error) }))
  return c.json({ error: 'Something broke. Try again.' }, 500)
})

app.notFound((c) => c.json({ error: 'Not found.' }, 404))

app.use(
  cors({
    origin: (_, c: Context<AppEnv>) => c.env.SITE_ORIGIN,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowHeaders: ['Authorization', 'Content-Type'],
    maxAge: 86_400,
  }),
)

app.use(async (c, next) => {
  c.header('Cache-Control', 'no-store')
  await next()
})

app.use(
  bodyLimit({
    maxSize: MAX_BODY_BYTES,
    onError: (c) => c.json({ error: 'That is too much text.' }, 413),
  }),
)

app.post('/login', async (c) => {
  const { password } = await readBody(c)
  if (typeof password !== 'string') throw new InvalidInput('Enter the password.')
  const { limit, windowMinutes } = WRONG_PASSWORDS
  const undoHit = await takeHit(c.req.raw, c.env.DB, 'login', limit, windowMinutes)
  const role = await roleForPassword(c.env, password)
  if (!role) throw new HTTPException(401, { message: 'That is not the password.' })
  await undoHit()
  return c.json({ role, token: await createToken(c.env, role) })
})

app.post('/analytics', async (c) => {
  const { name, detail, deviceId } = await readBody(c)
  if (!isTracked(name, detail) || !isDeviceId(deviceId)) throw new InvalidInput('That is not counted.')
  await takeHit(c.req.raw, c.env.DB, 'analytics', ANALYTICS.limit, ANALYTICS.windowMinutes)
  await track(c.env.DB, name, detail as string, deviceId)
  return c.json({})
})

// Everything below needs a password.
app.use(signedIn)

app.get('/calendar', async (c) => {
  const role = c.get('role')
  const events = await store.listEvents(c.env.DB)
  const emailsFriends = canEmailFriends(c.env)
  return c.json(
    role === 'admin'
      ? { role, emailsFriends, events, proposals: await store.listPending(c.env.DB) }
      : { role, emailsFriends, events: events.map(hideDetails), proposals: [] },
  )
})

app.post('/events', adminOnly, async (c) => {
  return c.json(await store.addEvent(c.env.DB, readEvent(await readBody(c))))
})

app.put('/events/:id', adminOnly, async (c) => {
  const found = await store.updateEvent(c.env.DB, c.req.param('id'), readEvent(await readBody(c)))
  if (!found) throw new HTTPException(404, { message: 'That event was deleted.' })
  return c.json({})
})

app.delete('/events/:id', adminOnly, async (c) => {
  await store.deleteEvent(c.env.DB, c.req.param('id'))
  return c.json({})
})

app.put('/events/:id/vote', async (c) => {
  const { deviceId, vote } = await readBody(c)
  if (!isDeviceId(deviceId) || !isVote(vote)) throw new InvalidInput('That vote is not valid.')
  return c.json(await castVote(c, deviceId, vote))
})

// Pages opened before version 1.3.0 still use this.
app.put('/events/:id/like', async (c) => {
  const { deviceId, liked } = await readBody(c)
  if (!isDeviceId(deviceId) || typeof liked !== 'boolean') throw new InvalidInput('That like is not valid.')
  return c.json(await castVote(c, deviceId, liked ? 1 : 0))
})

app.post('/proposals', async (c) => {
  const body = await readBody(c)
  const proposer = readText(body, 'proposer', 'Your name', true)
  const email = canEmailFriends(c.env) ? readEmail(body) : null
  const plan = readEvent(body)
  await takeHit(c.req.raw, c.env.DB, 'propose', PROPOSALS.limit, PROPOSALS.windowMinutes)
  await store.addProposal(c.env.DB, proposer, email, plan)
  const events = await store.listEvents(c.env.DB)
  c.executionCtx.waitUntil(sendEmail(c.env, proposalEmail(c.env, proposer, plan, events)))
  return c.json({})
})

app.post('/proposals/:id/approve', adminOnly, async (c) => {
  const event = readEvent(await readBody(c))
  const approved = await store.approveProposal(c.env.DB, c.req.param('id'), event)
  if (!approved) throw alreadyAnswered()
  if (approved.email) c.executionCtx.waitUntil(sendEmail(c.env, acceptedEmail(c.env, approved.email, event)))
  return c.json({})
})

app.post('/proposals/:id/decline', adminOnly, async (c) => {
  const reason = readText(await readBody(c), 'reason', 'The reason')
  const declined = await store.declineProposal(c.env.DB, c.req.param('id'))
  if (!declined) throw alreadyAnswered()
  if (declined.email) c.executionCtx.waitUntil(sendEmail(c.env, declinedEmail(c.env, declined.email, declined, reason)))
  return c.json({})
})

app.get('/ideas', adminOnly, async (c) => c.json(await store.listIdeas(c.env.DB)))

app.post('/ideas', async (c) => {
  const body = await readBody(c)
  const name = readText(body, 'proposer', 'Your name', true)
  const text = readText(body, 'idea', 'Your idea', true)
  await takeHit(c.req.raw, c.env.DB, 'idea', IDEAS.limit, IDEAS.windowMinutes)
  await store.addIdea(c.env.DB, name, text)
  return c.json({})
})

app.delete('/ideas/:id', adminOnly, async (c) => {
  await store.deleteIdea(c.env.DB, c.req.param('id'))
  return c.json({})
})

app.get('/analytics', adminOnly, async (c) => {
  const from = c.req.query('from')
  const utcOffsetMinutes = Number(c.req.query('utcOffsetMinutes'))
  if (!isDate(from) || !Number.isInteger(utcOffsetMinutes) || Math.abs(utcOffsetMinutes) > MAX_UTC_OFFSET_MINUTES) {
    throw new InvalidInput('Those dates are not valid.')
  }
  return c.json(await report(c.env.DB, from, utcOffsetMinutes))
})

export default app
