const DAY_MS = 86_400_000

const toUtcMs = (date: string) => Date.parse(`${date}T00:00:00Z`)

export const pad2 = (n: number) => String(n).padStart(2, '0')

export const isoDate = (year: number, month: number, day: number) =>
  `${year}-${pad2(month)}-${pad2(day)}`

export const addDays = (date: string, days: number) =>
  new Date(toUtcMs(date) + days * DAY_MS).toISOString().slice(0, 10)

export const daysBetween = (from: string, to: string) =>
  Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS)

export const weekday = (date: string) => new Date(toUtcMs(date)).getUTCDay()

export const isDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^20\d\d-\d\d-\d\d$/.test(value) &&
  !Number.isNaN(toUtcMs(value)) &&
  addDays(value, 0) === value

export const isTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

export const formatDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(toUtcMs(date))

export function formatTime(time: string) {
  const [hour, minute] = time.split(':').map(Number)
  const suffix = hour < 12 ? 'am' : 'pm'
  return `${hour % 12 || 12}${minute ? `:${pad2(minute)}` : ''}${suffix}`
}
