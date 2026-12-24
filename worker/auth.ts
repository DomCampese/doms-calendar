import type { Role } from '../shared/events'
import { HttpError } from './http'

const SESSION_DAYS: Record<Role, number> = { admin: 30, viewer: 180 }
const encoder = new TextEncoder()

const toHex = (bytes: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')

async function sameText(a: string, b: string) {
  const [hashA, hashB] = await Promise.all(
    [a, b].map((text) => crypto.subtle.digest('SHA-256', encoder.encode(text))),
  )
  return crypto.subtle.timingSafeEqual(hashA, hashB)
}

// Random, so a friend's token cannot be used to guess the admin password offline.
async function signingKey(db: D1Database) {
  const fresh = toHex(crypto.getRandomValues(new Uint8Array(32)))
  const [, stored] = await db.batch<{ value: string }>([
    db.prepare(`INSERT OR IGNORE INTO settings VALUES ('signing_key', ?)`).bind(fresh),
    db.prepare(`SELECT value FROM settings WHERE name = 'signing_key'`),
  ])
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(stored.results[0].value),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
}

const passwordFor = (env: Env, role: Role) =>
  role === 'admin' ? env.ADMIN_PASSWORD : env.VIEW_PASSWORD

// The password is signed too, so changing it ends every session that used it.
async function sign(env: Env, role: Role, expires: string) {
  const message = encoder.encode(`${role}.${expires}.${passwordFor(env, role)}`)
  return toHex(await crypto.subtle.sign('HMAC', await signingKey(env.DB), message))
}

export async function roleForPassword(env: Env, password: string): Promise<Role | null> {
  for (const role of ['admin', 'viewer'] as const) {
    const expected = passwordFor(env, role)
    if (expected && (await sameText(password, expected))) return role
  }
  return null
}

export async function createToken(env: Env, role: Role) {
  const expires = String(Date.now() + SESSION_DAYS[role] * 86_400_000)
  return `${role}.${expires}.${await sign(env, role, expires)}`
}

export async function requireRole(request: Request, env: Env): Promise<Role> {
  const token = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''
  const [role, expires, signature] = token.split('.')
  if (
    (role === 'admin' || role === 'viewer') &&
    signature &&
    passwordFor(env, role) &&
    Number(expires) > Date.now() &&
    (await sameText(signature, await sign(env, role, expires)))
  ) {
    return role
  }
  throw new HttpError(401, 'Enter the password again.')
}
