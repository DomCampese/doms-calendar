import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { sign, verify } from 'hono/jwt'
import type { Role } from '../shared/events'

export interface AppEnv {
  Bindings: Env
  Variables: { role: Role }
}

const ROLES = ['admin', 'viewer'] as const
const SESSION_DAYS: Record<Role, number> = { admin: 30, viewer: 180 }
const ALGORITHM = 'HS256'
const encoder = new TextEncoder()

async function sameText(a: string, b: string) {
  const [hashA, hashB] = await Promise.all(
    [a, b].map((text) => crypto.subtle.digest('SHA-256', encoder.encode(text))),
  )
  return crypto.subtle.timingSafeEqual(hashA, hashB)
}

const passwordFor = (env: Env, role: Role) =>
  role === 'admin' ? env.ADMIN_PASSWORD : env.VIEW_PASSWORD

// The password is part of the secret, so changing it ends every session that used it.
const secretFor = (env: Env, role: Role) => `${env.JWT_SECRET}.${passwordFor(env, role)}`

export async function roleForPassword(env: Env, password: string): Promise<Role | null> {
  for (const role of ROLES) {
    const expected = passwordFor(env, role)
    if (expected && (await sameText(password, expected))) return role
  }
  return null
}

export async function createToken(env: Env, role: Role) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS[role] * 86_400
  return sign({ role, exp }, secretFor(env, role), ALGORITHM)
}

/** Each role has its own secret, so the one that verifies the token says whose it is. */
async function roleFromToken(env: Env, token: string): Promise<Role | null> {
  for (const role of ROLES) {
    if (!passwordFor(env, role)) continue
    const valid = await verify(token, secretFor(env, role), ALGORITHM).catch(() => null)
    if (valid) return role
  }
  return null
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
