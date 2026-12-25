import type { CalendarEvent, Kind } from '../shared/events'

export const KIND_LABELS: Record<CalendarEvent['kind'], string> = {
  trip: 'Trip',
  out: 'Going out',
  hangout: 'Hangout',
  party: 'Party',
  family: 'Family',
  work: 'Work',
  other: 'Something else',
  busy: 'Busy',
}

export const LEGEND: CalendarEvent['kind'][] = ['trip', 'out', 'hangout', 'party', 'family', 'work', 'other', 'busy']
export const DEFAULT_KIND: Kind = 'hangout'
