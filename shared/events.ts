import { addDays, daysBetween, formatDate, formatTime, isDate, isTime } from './dates'

/** In the order they are shown. New plans start as the first. */
export const KINDS = ['hangout', 'trip', 'out', 'party', 'family', 'work', 'other'] as const
export type Kind = (typeof KINDS)[number]

/** Dates and times are wall-clock values where the event happens, with no time zone. */
export interface When {
  startDate: string
  /** Inclusive. */
  endDate: string
  /** Null for an all-day event, together with endTime. */
  startTime: string | null
  endTime: string | null
}

export interface EventDetails extends When {
  title: string
  people: string
  place: string
  notes: string
  kind: Kind
}

export interface EventInput extends EventDetails {
  tentative: boolean
  busy: boolean
}

/** A like, a dislike, or neither. */
export type Vote = 1 | -1 | 0

/** Friends receive a busy event with kind 'busy' and its details blank. */
export interface CalendarEvent extends Omit<EventInput, 'kind'> {
  id: string
  kind: Kind | 'busy'
  /** The friend who suggested it. Empty for Dom's own plans, and for older ones, whose friends were not told it would show. */
  proposer: string
  /** Likes minus dislikes. */
  likes: number
}

export interface Proposal extends EventInput {
  id: string
  proposer: string
  /** Where to send Dom's answer. Null if none was given. */
  email: string | null
  createdAt: string
}

export type Role = 'admin' | 'viewer'

export const LIMITS = { title: 120, people: 200, place: 200, notes: 2000, proposer: 60, email: 254, reason: 500, idea: 1000 }

/** A friend's idea for the calendar. */
export interface Idea {
  id: string
  createdAt: string
  /** Empty for the oldest ideas, which were left without a name. */
  name: string
  text: string
}

const MAX_DAYS = 366

const spanStart = (e: When) => `${e.startDate}T${e.startTime ?? '00:00'}`
const spanEnd = (e: When) =>
  e.endTime ? `${e.endDate}T${e.endTime}` : `${addDays(e.endDate, 1)}T00:00`

export const byStart = (a: When, b: When) =>
  spanStart(a) < spanStart(b) ? -1 : spanStart(a) > spanStart(b) ? 1 : 0

const LATE_NIGHT_END = '06:00'

/** A night out that ends at 2am is drawn on the evening it started. */
export const lastShownDate = (e: When) =>
  e.endTime && e.endTime <= LATE_NIGHT_END && e.endDate > e.startDate
    ? addDays(e.endDate, -1)
    : e.endDate

/** A late night does not clash with an all-day plan on the morning it ends. */
export const overlaps = (a: When, b: When) =>
  a.startTime && b.startTime
    ? spanStart(a) < spanEnd(b) && spanStart(b) < spanEnd(a)
    : a.startDate <= lastShownDate(b) && b.startDate <= lastShownDate(a)

export const clashesWith = (event: CalendarEvent, events: CalendarEvent[]) =>
  events.filter((other) => other.id !== event.id && overlaps(other, event))

/** True only for Dom. Friends get a private plan with kind 'busy'. */
export const isPrivate = (event: Pick<CalendarEvent, 'busy' | 'kind'>) => event.busy && event.kind !== 'busy'

export const hideDetails = (event: CalendarEvent): CalendarEvent =>
  event.busy
    ? { ...event, title: 'Busy', kind: 'busy', people: '', place: '', notes: '', proposer: '', likes: 0 }
    : event

export function describeWhen(e: When) {
  const day = (date: string) =>
    formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' })
  const lastDate = lastShownDate(e)
  if (!e.startTime || !e.endTime) {
    return e.startDate === e.endDate ? day(e.startDate) : `${day(e.startDate)} to ${day(e.endDate)}`
  }
  return lastDate === e.startDate
    ? `${day(e.startDate)}, ${formatTime(e.startTime)} to ${formatTime(e.endTime)}`
    : `${day(e.startDate)}, ${formatTime(e.startTime)} to ${day(e.endDate)}, ${formatTime(e.endTime)}`
}

export class InvalidInput extends Error {}

type Fields = Record<string, unknown>

export function asFields(input: unknown): Fields {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new InvalidInput('Expected an object.')
  }
  return input as Fields
}

const MULTILINE = new Set<keyof typeof LIMITS>(['notes', 'reason', 'idea'])

export function readText(input: Fields, field: keyof typeof LIMITS, label: string, required = false) {
  const raw = input[field] ?? ''
  if (typeof raw !== 'string') throw new InvalidInput(`${label} must be text.`)
  const value = MULTILINE.has(field) ? raw.trim() : raw.replace(/\s+/g, ' ').trim()
  if (required && !value) throw new InvalidInput(`${label} is missing.`)
  if (value.length > LIMITS[field]) {
    throw new InvalidInput(`${label} is longer than ${LIMITS[field]} characters.`)
  }
  return value
}

// One plain address: no spaces, lists or display names.
const EMAIL = /^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[^\s@<>,;:"()]+$/

export function readEmail(input: Fields) {
  const email = readText(input, 'email', 'The email')
  if (email && !EMAIL.test(email)) throw new InvalidInput('That email address does not look right.')
  return email || null
}

function readDetails(input: Fields): EventDetails {
  const { startDate, endDate, kind } = input
  const startTime = input.startTime ?? null
  const endTime = input.endTime ?? null
  if (!isDate(startDate) || !isDate(endDate)) throw new InvalidInput('Pick a start and end date.')
  if (endDate < startDate) throw new InvalidInput('It ends before it starts.')
  if (daysBetween(startDate, endDate) > MAX_DAYS) throw new InvalidInput('It is longer than a year.')
  if ((startTime === null) !== (endTime === null)) {
    throw new InvalidInput('Give both a start and an end time.')
  }
  if ((startTime !== null && !isTime(startTime)) || (endTime !== null && !isTime(endTime))) {
    throw new InvalidInput('That time is not valid.')
  }
  if (!KINDS.includes(kind as Kind)) throw new InvalidInput('Pick a type of plan.')
  const when = { startDate, endDate, startTime, endTime } as When
  if (startTime !== null && spanEnd(when) === spanStart(when)) {
    throw new InvalidInput('It starts and ends at the same time.')
  }
  if (spanEnd(when) < spanStart(when)) throw new InvalidInput('It ends before it starts.')
  return {
    ...when,
    kind: kind as Kind,
    title: readText(input, 'title', 'The title', true),
    people: readText(input, 'people', 'The list of people'),
    place: readText(input, 'place', 'The place'),
    notes: readText(input, 'notes', 'The note'),
  }
}

export const readEvent = (input: Fields): EventInput => ({
  ...readDetails(input),
  tentative: input.tentative === true,
  busy: input.busy === true,
})
