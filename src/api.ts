import type { CalendarEvent, EventInput, Idea, Proposal, Role } from '../shared/events'

const API_URL: string = import.meta.env.VITE_API_URL ?? ''
const SESSION_KEY = 'doms-calendar-session'
const DEVICE_ID_KEY = 'doms-calendar-device-id'
/** Where the id was kept at first. A new one would let the same browser like a plan twice. */
const OLD_DEVICE_ID_KEY = 'doms-calendar-phone'

export interface Calendar {
  role: Role
  /** Whether a friend can ask for Dom's answer by email. */
  emailsFriends: boolean
  events: CalendarEvent[]
  proposals: Proposal[]
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export const hasSession = () => localStorage.getItem(SESSION_KEY) !== null
/** Read from the token, so the header is right before the calendar loads. The server checks it. */
export const sessionRole = () => localStorage.getItem(SESSION_KEY)?.split('.')[0] as Role | undefined
export const endSession = () => localStorage.removeItem(SESSION_KEY)

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}/api/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${localStorage.getItem(SESSION_KEY) ?? ''}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Could not reach the calendar. Check your connection.')
  }
  const answer = await response.json().catch(() => ({ error: 'Something broke. Try again.' }))
  if (!response.ok) throw new ApiError(response.status, answer.error)
  return answer as T
}

export async function logIn(password: string) {
  const { token } = await call<{ token: string }>('POST', 'login', { password })
  localStorage.setItem(SESSION_KEY, token)
}

export const loadCalendar = () => call<Calendar>('GET', 'calendar')
export const addEvent = (event: EventInput) => call('POST', 'events', event)
export const saveEvent = (id: string, event: EventInput) => call('PUT', `events/${id}`, event)
export const deleteEvent = (id: string) => call('DELETE', `events/${id}`)
export function likeEvent(id: string, liked: boolean) {
  const deviceId =
    localStorage.getItem(DEVICE_ID_KEY) ?? localStorage.getItem(OLD_DEVICE_ID_KEY) ?? crypto.randomUUID()
  localStorage.setItem(DEVICE_ID_KEY, deviceId)
  return call<{ likes: number }>('PUT', `events/${id}/like`, { deviceId, liked })
}
export const propose = (proposer: string, email: string, event: EventInput) =>
  call('POST', 'proposals', { ...event, proposer, email })
export const approve = (id: string, event: EventInput) =>
  call('POST', `proposals/${id}/approve`, event)
export const decline = (id: string, reason: string) =>
  call('POST', `proposals/${id}/decline`, { reason })
export const loadIdeas = () => call<Idea[]>('GET', 'ideas')
export const sendIdea = (proposer: string, idea: string) => call('POST', 'ideas', { proposer, idea })
export const deleteIdea = (id: string) => call('DELETE', `ideas/${id}`)
