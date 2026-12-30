import type { Report } from '../shared/analytics'
import type { CalendarEvent, EventInput, Idea, Proposal, Role } from '../shared/events'

const API_URL: string = import.meta.env.VITE_API_URL ?? ''
const SESSION_KEY = 'doms-calendar-token'
const DEVICE_ID_KEY = 'doms-calendar-device-id'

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
export function sessionRole() {
  const token = localStorage.getItem(SESSION_KEY)
  return token ? (JSON.parse(atob(token.split('.')[1])).role as Role) : undefined
}
export const endSession = () => localStorage.removeItem(SESSION_KEY)

async function makeRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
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
  const { token } = await makeRequest<{ token: string }>('POST', 'login', { password })
  localStorage.setItem(SESSION_KEY, token)
}

export const loadCalendar = () => makeRequest<Calendar>('GET', 'calendar')
export const addEvent = (event: EventInput) => makeRequest('POST', 'events', event)
export const saveEvent = (id: string, event: EventInput) => makeRequest('PUT', `events/${id}`, event)
export const deleteEvent = (id: string) => makeRequest('DELETE', `events/${id}`)
function deviceId() {
  const id = localStorage.getItem(DEVICE_ID_KEY) ?? crypto.randomUUID()
  localStorage.setItem(DEVICE_ID_KEY, id)
  return id
}
export const likeEvent = (id: string, liked: boolean) =>
  makeRequest<{ likes: number }>('PUT', `events/${id}/like`, { deviceId: deviceId(), liked })
export const propose = (proposer: string, email: string, event: EventInput) =>
  makeRequest('POST', 'proposals', { ...event, proposer, email })
export const approve = (id: string, event: EventInput) =>
  makeRequest('POST', `proposals/${id}/approve`, event)
export const decline = (id: string, reason: string) =>
  makeRequest('POST', `proposals/${id}/decline`, { reason })
export const loadIdeas = () => makeRequest<Idea[]>('GET', 'ideas')
export const sendIdea = (proposer: string, idea: string) => makeRequest('POST', 'ideas', { proposer, idea })
export const deleteIdea = (id: string) => makeRequest('DELETE', `ideas/${id}`)
export const track = (name: string, detail: string) =>
  makeRequest('POST', 'analytics', { name, detail, deviceId: deviceId() })
export const loadReport = (from: string) =>
  makeRequest<Report>('GET', `analytics?from=${from}&utcOffsetMinutes=${-new Date().getTimezoneOffset()}`)
