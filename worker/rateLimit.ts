import { HTTPException } from 'hono/http-exception'

// One home connection usually owns a whole IPv6 /64, so count it as one address.
function clientAddress(request: Request) {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  if (!ip.includes(':')) return ip
  const [head, tail] = ip.split('::')
  const groups = head.split(':')
  if (tail !== undefined) {
    const tailGroups = tail ? tail.split(':') : []
    while (groups.length + tailGroups.length < 8) groups.push('0')
  }
  return groups.slice(0, 4).join(':')
}

export async function takeHit(
  request: Request,
  db: D1Database,
  action: string,
  limit: number,
  windowMinutes: number,
) {
  const now = Date.now()
  const bucket = `${action}:${clientAddress(request)}`
  const [, counted] = await db.batch<{ hits: number }>([
    db.prepare('DELETE FROM rate_limits WHERE resets_at <= ?').bind(now),
    db
      .prepare(
        `INSERT INTO rate_limits VALUES (?, 1, ?)
         ON CONFLICT (bucket) DO UPDATE SET hits = hits + 1 RETURNING hits`,
      )
      .bind(bucket, now + windowMinutes * 60_000),
  ])
  if (counted.results[0].hits > limit) {
    throw new HTTPException(429, { message: 'Too many tries. Wait a while and try again.' })
  }
  return () =>
    db.prepare('UPDATE rate_limits SET hits = hits - 1 WHERE bucket = ?').bind(bucket).run()
}
