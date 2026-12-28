import {
  asFields,
  hideDetails,
  InvalidInput,
  readEmail,
  readEvent,
  readText,
  type Role,
} from '../shared/events'
import { createToken, requireRole, roleForPassword } from './auth'
import { acceptedEmail, canEmailFriends, declinedEmail, proposalEmail, sendEmail } from './email'
import { HttpError, readJson } from './http'
import { takeHit } from './rateLimit'
import * as store from './store'

interface Call {
  request: Request
  env: Env
  ctx: ExecutionContext
  role: Role
  id: string
}

interface Route {
  method: string
  path: RegExp
  adminOnly: boolean
  handle(call: Call): Promise<unknown>
}

const WRONG_PASSWORDS = { limit: 10, windowMinutes: 15 }
const PROPOSALS = { limit: 10, windowMinutes: 60 }
const IDEAS = { limit: 10, windowMinutes: 60 }
const LIKES = { limit: 100, windowMinutes: 60 }

/** The random id a browser likes plans with. */
const DEVICE_ID = /^[\da-f-]{36}$/

const alreadyAnswered = () => new HttpError(409, 'That proposal was already answered.')

const readBody = async (request: Request) => asFields(await readJson(request))

async function logIn(request: Request, env: Env) {
  const { password } = await readBody(request)
  if (typeof password !== 'string') throw new InvalidInput('Enter the password.')
  const { limit, windowMinutes } = WRONG_PASSWORDS
  const undoHit = await takeHit(request, env.DB, 'login', limit, windowMinutes)
  const role = await roleForPassword(env, password)
  if (!role) throw new HttpError(401, 'That is not the password.')
  await undoHit()
  return { role, token: await createToken(env, role) }
}

const ROUTES: Route[] = [
  {
    method: 'GET',
    path: /^\/api\/calendar$/,
    adminOnly: false,
    async handle({ env, role }) {
      const events = await store.listEvents(env.DB)
      const emailsFriends = canEmailFriends(env)
      return role === 'admin'
        ? { role, emailsFriends, events, proposals: await store.listPending(env.DB) }
        : { role, emailsFriends, events: events.map(hideDetails), proposals: [] }
    },
  },
  {
    method: 'POST',
    path: /^\/api\/events$/,
    adminOnly: true,
    async handle({ request, env }) {
      return store.addEvent(env.DB, readEvent(await readBody(request)))
    },
  },
  {
    method: 'PUT',
    path: /^\/api\/events\/([\w-]+)$/,
    adminOnly: true,
    async handle({ request, env, id }) {
      const found = await store.updateEvent(env.DB, id, readEvent(await readBody(request)))
      if (!found) throw new HttpError(404, 'That event was deleted.')
      return {}
    },
  },
  {
    method: 'DELETE',
    path: /^\/api\/events\/([\w-]+)$/,
    adminOnly: true,
    async handle({ env, id }) {
      await store.deleteEvent(env.DB, id)
      return {}
    },
  },
  {
    method: 'PUT',
    path: /^\/api\/events\/([\w-]+)\/like$/,
    adminOnly: false,
    async handle({ request, env, id }) {
      const body = await readBody(request)
      // A calendar opened before the rename still sends phone.
      const { liked, deviceId = body.phone } = body
      if (typeof deviceId !== 'string' || !DEVICE_ID.test(deviceId) || typeof liked !== 'boolean') {
        throw new InvalidInput('That like is not valid.')
      }
      await takeHit(request, env.DB, 'like', LIKES.limit, LIKES.windowMinutes)
      const likes = await store.likeEvent(env.DB, id, deviceId, liked)
      if (likes === null) throw new HttpError(404, 'That plan is no longer here.')
      return { likes }
    },
  },
  {
    method: 'POST',
    path: /^\/api\/proposals$/,
    adminOnly: false,
    async handle({ request, env, ctx }) {
      const body = await readBody(request)
      const proposer = readText(body, 'proposer', 'Your name', true)
      const email = canEmailFriends(env) ? readEmail(body) : null
      const plan = readEvent(body)
      await takeHit(request, env.DB, 'propose', PROPOSALS.limit, PROPOSALS.windowMinutes)
      await store.addProposal(env.DB, proposer, email, plan)
      const events = await store.listEvents(env.DB)
      ctx.waitUntil(sendEmail(env, proposalEmail(env, proposer, plan, events)))
      return {}
    },
  },
  {
    method: 'POST',
    path: /^\/api\/proposals\/([\w-]+)\/approve$/,
    adminOnly: true,
    async handle({ request, env, ctx, id }) {
      const event = readEvent(await readBody(request))
      const approved = await store.approveProposal(env.DB, id, event)
      if (!approved) throw alreadyAnswered()
      if (approved.email) ctx.waitUntil(sendEmail(env, acceptedEmail(env, approved.email, event)))
      return {}
    },
  },
  {
    method: 'POST',
    path: /^\/api\/proposals\/([\w-]+)\/decline$/,
    adminOnly: true,
    async handle({ request, env, ctx, id }) {
      const reason = readText(await readBody(request), 'reason', 'The reason')
      const declined = await store.declineProposal(env.DB, id)
      if (!declined) throw alreadyAnswered()
      if (declined.email) ctx.waitUntil(sendEmail(env, declinedEmail(env, declined.email, declined, reason)))
      return {}
    },
  },
  {
    method: 'GET',
    path: /^\/api\/ideas$/,
    adminOnly: true,
    handle: ({ env }) => store.listIdeas(env.DB),
  },
  {
    method: 'POST',
    path: /^\/api\/ideas$/,
    adminOnly: false,
    async handle({ request, env }) {
      const body = await readBody(request)
      const name = readText(body, 'proposer', 'Your name', true)
      const text = readText(body, 'idea', 'Your idea', true)
      await takeHit(request, env.DB, 'idea', IDEAS.limit, IDEAS.windowMinutes)
      await store.addIdea(env.DB, name, text)
      return {}
    },
  },
  {
    method: 'DELETE',
    path: /^\/api\/ideas\/([\w-]+)$/,
    adminOnly: true,
    async handle({ env, id }) {
      await store.deleteIdea(env.DB, id)
      return {}
    },
  },
]

async function answer(request: Request, env: Env, ctx: ExecutionContext) {
  const { pathname } = new URL(request.url)
  if (request.method === 'POST' && pathname === '/api/login') return logIn(request, env)
  for (const route of ROUTES) {
    const match = route.method === request.method && route.path.exec(pathname)
    if (!match) continue
    const role = await requireRole(request, env)
    if (route.adminOnly && role !== 'admin') throw new HttpError(403, 'Only Dom can do that.')
    return route.handle({ request, env, ctx, role, id: match[1] ?? '' })
  }
  throw new HttpError(404, 'Not found.')
}

function errorResponse(error: unknown, headers: HeadersInit) {
  if (error instanceof InvalidInput) return Response.json({ error: error.message }, { status: 400, headers })
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status, headers })
  }
  console.error(JSON.stringify({ message: 'request failed', error: String(error) }))
  return Response.json({ error: 'Something broke. Try again.' }, { status: 500, headers })
}

export default {
  async fetch(request, env, ctx) {
    const headers = {
      'Access-Control-Allow-Origin': env.SITE_ORIGIN,
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': 'no-store',
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    try {
      return Response.json(await answer(request, env, ctx), { headers })
    } catch (error) {
      return errorResponse(error, headers)
    }
  },
} satisfies ExportedHandler<Env>
