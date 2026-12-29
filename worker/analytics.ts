import { TRACKED, type Count, type Report, type Summary, type TrackedName } from '../shared/analytics'

const REPEAT_MINUTES = 30
const KEEP_DAYS = 365

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

/** The same thing from the same browser within half an hour counts once. */
export const track = (db: D1Database, name: TrackedName, detail: string, deviceId: string) =>
  db.batch([
    db
      .prepare(
        `INSERT INTO analytics (created_at, name, detail, device_id)
         SELECT ?1, ?2, ?3, ?4 WHERE NOT EXISTS (
           SELECT 1 FROM analytics WHERE name = ?2 AND detail = ?3 AND device_id = ?4 AND created_at > ?5
         )`,
      )
      .bind(minutesAgo(0), name, detail, deviceId, minutesAgo(REPEAT_MINUTES)),
    db.prepare('DELETE FROM analytics WHERE created_at < ?').bind(minutesAgo(KEEP_DAYS * 24 * 60)),
  ])

interface CountRow extends Count {
  name: string
  day: string
  detail: string
}

/** Days start at midnight where the admin is, which is `utcOffsetMinutes` ahead of UTC. */
export async function report(db: D1Database, from: string, utcOffsetMinutes: number): Promise<Report> {
  const countBy = (column?: 'day' | 'detail') =>
    db
      .prepare(
        `SELECT name, ${column ? `${column},` : ''} COUNT(*) AS total, COUNT(DISTINCT device_id) AS visitors
         FROM (SELECT *, date(created_at, ?2) AS day FROM analytics)
         WHERE day >= ?1 GROUP BY name${column ? `, ${column}` : ''}`,
      )
      .bind(from, `${utcOffsetMinutes} minutes`)
  const [totals, days, details] = await db.batch<CountRow>([countBy(), countBy('day'), countBy('detail')])

  const names = Object.keys(TRACKED) as TrackedName[]
  const result = Object.fromEntries(
    names.map((name): [string, Summary] => [name, { total: 0, visitors: 0, days: {}, details: {} }]),
  ) as Report
  const isListed = (row: CountRow): row is CountRow & { name: TrackedName } => Object.hasOwn(result, row.name)
  for (const { name, total, visitors } of totals.results.filter(isListed)) Object.assign(result[name], { total, visitors })
  for (const { name, day, total, visitors } of days.results.filter(isListed)) result[name].days[day] = { total, visitors }
  for (const { name, detail, total, visitors } of details.results.filter(isListed)) result[name].details[detail] = { total, visitors }
  return result
}
