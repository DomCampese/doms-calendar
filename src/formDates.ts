import { addDays, daysBetween, isDate } from '../shared/dates'
import type { When } from '../shared/events'

/** Moves the end date along with the start, so the plan keeps its length. */
export const movedEndDate = (endDate: string, oldStart: string, newStart: string) =>
  isDate(endDate) ? addDays(endDate, daysBetween(oldStart, newStart)) : newStart

/** 9pm to 1am with one date means it ends the next morning. */
export function rollPastMidnight<T extends When>(event: T): T {
  const endsNextDay =
    isDate(event.endDate) &&
    event.startDate === event.endDate &&
    event.startTime &&
    event.endTime &&
    event.endTime < event.startTime
  return endsNextDay ? { ...event, endDate: addDays(event.endDate, 1) } : event
}
