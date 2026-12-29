interface Tracked {
  title: string
  details: Record<string, string>
  /** A repeat from the same browser sooner than this is not counted. */
  repeatMinutes: number
}

/** Everything that is counted. Each entry gets its own section on the analytics page. */
export const TRACKED = {
  'page-view': {
    title: 'Page views',
    details: { calendar: 'Calendar', login: 'Sign-in', about: 'About' },
    repeatMinutes: 30,
  },
  'plan-opened': {
    title: 'Plans opened',
    details: {
      list: 'From the list',
      month: 'From the month',
      day: 'From a day',
      overlap: 'From an overlap',
      link: 'From a shared link',
    },
    repeatMinutes: 0,
  },
  action: {
    title: 'Other actions',
    details: {
      'sign-in': 'Sign in',
      like: 'Like a plan',
      dislike: 'Dislike a plan',
      'start-suggestion': 'Start a suggestion',
      'send-suggestion': 'Send a suggestion',
      'send-idea': 'Send an idea',
      'share-plan': 'Share a plan',
      'share-calendar': 'Share the calendar',
      'show-list': 'Switch to the list',
      'show-month': 'Switch to the month',
      'change-month': 'Change the month',
      'open-day': 'Open a day',
    },
    repeatMinutes: 0,
  },
} satisfies Record<string, Tracked>

export type TrackedName = keyof typeof TRACKED
export type DetailOf<N extends TrackedName> = keyof (typeof TRACKED)[N]['details'] & string

/** How many days the page shows, today included. */
export const REPORT_DAYS = 30

export interface Count {
  total: number
  visitors: number
}

export const NOTHING: Count = { total: 0, visitors: 0 }

export const countVisitors = (n: number) => (n === 1 ? '1 visitor' : `${n} visitors`)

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
