import { KINDS, type CalendarEvent } from '../shared/events'

export const KIND_LABELS: Record<CalendarEvent['kind'], string> = {
  hangout: 'Hangout',
  trip: 'Trip',
  out: 'Going out',
  party: 'Party',
  family: 'Family',
  work: 'Work',
  other: 'Something else',
  busy: 'Busy',
}

export const LEGEND: CalendarEvent['kind'][] = [...KINDS, 'busy']
