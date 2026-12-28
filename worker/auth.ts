import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { decode, sign, verify } from 'hono/jwt'
import type { Role } from '../shared/events'

export interface AppEnv {
  Bindings: Env
  Variables: { role: Role }
}

const SESSION_DAYS: Record<Role, number> = { admin: 30, viewer: 180 }
const ALGORITHM = 'HS256'
const encoder = new TextEncoder()

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

async function sameText(a: string, b: string) {
  const [hashA, hashB] = await Promise.all(
    [a, b].map((text) => crypto.subtle.digest('SHA-256', encoder.encode(text))),
  )
  return crypto.subtle.timingSafeEqual(hashA, hashB)
}

const passwordFor = (env: Env, role: Role) =>
  role === 'admin' ? env.ADMIN_PASSWORD : env.VIEW_PASSWORD

/**
 * The stored part is random, so a token cannot be used to guess a password offline.
 * The password is in it too, so changing it ends every session that used it.
 */
async function secretFor(env: Env, role: Role) {
  const fresh = toHex(crypto.getRandomValues(new Uint8Array(32)))
  const [, stored] = await env.DB.batch<{ value: string }>([
    env.DB.prepare(`INSERT OR IGNORE INTO settings VALUES ('signing_key', ?)`).bind(fresh),
    env.DB.prepare(`SELECT value FROM settings WHERE name = 'signing_key'`),
  ])
  return `${stored.results[0].value}.${passwordFor(env, role)}`
}

export async function roleForPassword(env: Env, password: string): Promise<Role | null> {
  for (const role of ['admin', 'viewer'] as const) {
    const expected = passwordFor(env, role)
    if (expected && (await sameText(password, expected))) return role
  }
  return null
}

export async function createToken(env: Env, role: Role) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS[role] * 86_400
  return sign({ role, exp }, await secretFor(env, role), ALGORITHM)
}

/** Not to be trusted before the token is verified. */
function claimedRole(token: string): Role | null {
  try {
    const { role } = decode(token).payload
    return role === 'admin' || role === 'viewer' ? role : null
  } catch {
    return null
  }
}

async function roleFromToken(env: Env, token: string): Promise<Role | null> {
  const role = claimedRole(token)
  if (!role || !passwordFor(env, role)) return null
  // Outside the try, so a database problem is not mistaken for a bad token and signs nobody out.
  const secret = await secretFor(env, role)
  try {
    await verify(token, secret, ALGORITHM)
    return role
  } catch {
    return null
  }
}

export const signedIn = createMiddleware<AppEnv>(async (c, next) => {
  const token = c.req.header('Authorization')?.replace(/^Bearer /, '') ?? ''
  const role = await roleFromToken(c.env, token)
  if (!role) throw new HTTPException(401, { message: 'Enter the password again.' })
  c.set('role', role)
  await next()
})

export const adminOnly = createMiddleware<AppEnv>(async (c, next) => {
  if (c.get('role') !== 'admin') throw new HTTPException(403, { message: 'Only Dom can do that.' })
  await next()
})
