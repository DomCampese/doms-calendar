/** Everything that is counted. Each entry gets its own section on the analytics page. */
export const TRACKED = {
  'page-view': {
    title: 'Page views',
    details: { calendar: 'Calendar', login: 'Sign-in', about: 'About' },
  },
} satisfies Record<string, { title: string; details: Record<string, string> }>

export type TrackedName = keyof typeof TRACKED
export type DetailOf<N extends TrackedName> = keyof (typeof TRACKED)[N]['details'] & string

/** How many days the page shows, today included. */
export const REPORT_DAYS = 30

export interface Count {
  total: number
  visitors: number
}

export interface Summary extends Count {
  /** Days and details with nothing counted are left out. */
  days: Record<string, Count>
  details: Record<string, Count>
}

export type Report = Record<TrackedName, Summary>

export function isTracked(name: unknown, detail: unknown): name is TrackedName {
  if (typeof name !== 'string' || typeof detail !== 'string' || !Object.hasOwn(TRACKED, name)) return false
  return Object.hasOwn(TRACKED[name as TrackedName].details, detail)
}
