import { addDays, daysBetween, isoDate, weekday } from './dates'
import { byStart, lastShownDate, type When } from './events'

export interface Month {
  year: number
  /** 1 to 12. */
  month: number
}

export const monthOf = (date: string): Month => ({
  year: Number(date.slice(0, 4)),
  month: Number(date.slice(5, 7)),
})

export function shiftMonth({ year, month }: Month, by: number): Month {
  const index = year * 12 + (month - 1) + by
  return { year: Math.floor(index / 12), month: (index % 12) + 1 }
}

/** Weeks run Sunday to Saturday and include the neighbouring months' days. */
export function weeksOf({ year, month }: Month): string[][] {
  const first = isoDate(year, month, 1)
  const next = shiftMonth({ year, month }, 1)
  const end = isoDate(next.year, next.month, 1)
  const weeks: string[][] = []
  for (let day = addDays(first, -weekday(first)); day < end; day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)))
  }
  return weeks
}

export interface Bar<T> {
  event: T
  lane: number
  /** 0 is Sunday. */
  column: number
  span: number
  startsHere: boolean
  endsHere: boolean
}

export const shownOn = (event: When, date: string) =>
  event.startDate <= date && lastShownDate(event) >= date

/** Gives each event in a week the first lane free for all of its days. */
export function layOutWeek<T extends When>(events: T[], week: string[]): Bar<T>[] {
  const [first, last] = [week[0], week[6]]
  const shown = events
    .filter((e) => e.startDate <= last && lastShownDate(e) >= first)
    .map((event) => {
      const from = event.startDate < first ? first : event.startDate
      const lastDate = lastShownDate(event)
      const to = lastDate > last ? last : lastDate
      return {
        event,
        column: daysBetween(first, from),
        span: daysBetween(from, to) + 1,
        startsHere: event.startDate >= first,
        endsHere: lastDate <= last,
      }
    })
    .sort((a, b) => a.column - b.column || b.span - a.span || byStart(a.event, b.event))
  const laneEnds: number[] = []
  return shown.map((bar) => {
    let lane = laneEnds.findIndex((end) => end <= bar.column)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = bar.column + bar.span
    return { ...bar, lane }
  })
}
