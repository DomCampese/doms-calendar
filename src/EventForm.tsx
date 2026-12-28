import { useRef, useState } from 'preact/hooks'
import { isDate } from '../shared/dates'
import {
  describeWhen,
  KINDS,
  LIMITS,
  overlaps,
  type CalendarEvent,
  type EventInput,
  type Role,
} from '../shared/events'
import { joinPeople, splitPeople } from '../shared/people'
import { movedEndDate, rollPastMidnight } from './formDates'
import { KIND_LABELS } from './kinds'
import { PeopleField } from './PeopleField'
import './clash.css'
import './kinds.css'
import './EventForm.css'

const PROPOSER_KEY = 'doms-calendar-name'
const EMAIL_KEY = 'doms-calendar-email'

interface Props {
  role: Role
  start: EventInput
  events: CalendarEvent[]
  /** The event being edited, which must not clash with itself. */
  editingId?: string
  asksForEmail: boolean
  submitLabel: string
  onSubmit(event: EventInput, proposer: string, email: string): Promise<void>
}

export const blankEvent = (date: string): EventInput => ({
  title: '',
  kind: KINDS[0],
  startDate: date,
  endDate: date,
  startTime: '19:00',
  endTime: '22:00',
  people: '',
  place: '',
  notes: '',
  tentative: false,
  busy: false,
})

export function EventForm({ role, start, events, editingId, asksForEmail, submitLabel, onSubmit }: Props) {
  const [event, setEvent] = useState(start)
  const [proposer, setProposer] = useState(localStorage.getItem(PROPOSER_KEY) ?? '')
  const [email, setEmail] = useState(localStorage.getItem(EMAIL_KEY) ?? '')
  const [person, setPerson] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const isAdmin = role === 'admin'
  const change = (fields: Partial<EventInput>) => setEvent((old) => ({ ...old, ...fields }))
  // The start field is empty while a date is being retyped, so the length is measured from the last full date.
  const lastStart = useRef(start.startDate)
  function changeStart(startDate: string) {
    if (!isDate(startDate)) return change({ startDate })
    change({ startDate, endDate: movedEndDate(event.endDate, lastStart.current, startDate) })
    lastStart.current = startDate
  }
  const allDay = event.startTime === null
  const final = rollPastMidnight(event)
  const datesReady = isDate(final.startDate) && isDate(final.endDate) && final.endDate >= final.startDate
  const clashes = datesReady
    ? events.filter((other) => other.id !== editingId && overlaps(other, final))
    : []

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    if (!isAdmin) localStorage.setItem(PROPOSER_KEY, proposer)
    if (asksForEmail) localStorage.setItem(EMAIL_KEY, email)
    try {
      const people = person.trim() ? joinPeople(splitPeople(`${final.people}, ${person}`)) : final.people
      await onSubmit({ ...final, people }, proposer, asksForEmail ? email : '')
    } catch (problem) {
      setError((problem as Error).message)
      setSaving(false)
    }
  }

  return (
    <form class="event-form" onSubmit={submit}>
      {!isAdmin && (
        <label>
          Your name
          <input id="proposer" required maxLength={LIMITS.proposer} autocomplete="name" value={proposer} onInput={(e) => setProposer(e.currentTarget.value)} />
          {!event.busy && <small>Shows on the plan if Dom approves it.</small>}
        </label>
      )}
      <label>
        What
        <input id="title" required maxLength={LIMITS.title} value={event.title} onInput={(e) => change({ title: e.currentTarget.value })} />
      </label>
      <fieldset class="kinds">
        <legend>Type</legend>
        {KINDS.map((kind) => (
          <label key={kind} class={`chip kind-${kind}`}>
            <input type="radio" name="kind" checked={event.kind === kind} onChange={() => change({ kind })} />
            <span>{KIND_LABELS[kind]}</span>
          </label>
        ))}
      </fieldset>
      <label class="switch">
        <input
          id="all-day"
          type="checkbox"
          checked={allDay}
          onChange={() => change(allDay ? { startTime: '19:00', endTime: '22:00' } : { startTime: null, endTime: null })}
        />
        All day
      </label>
      <div class="pair">
        <label>
          Starts
          <input
            id="start-date"
            type="date"
            required
            value={event.startDate}
            onInput={(e) => changeStart(e.currentTarget.value)}
          />
        </label>
        <label>
          Ends
          <input id="end-date" type="date" required min={event.startDate} value={event.endDate} onInput={(e) => change({ endDate: e.currentTarget.value })} />
        </label>
      </div>
      {!allDay && (
        <div class="pair">
          <label>
            From
            <input id="start-time" type="time" required value={event.startTime ?? ''} onInput={(e) => change({ startTime: e.currentTarget.value })} />
          </label>
          <label>
            Until
            <input id="end-time" type="time" required value={event.endTime ?? ''} onInput={(e) => change({ endTime: e.currentTarget.value })} />
          </label>
        </div>
      )}
      {clashes.length > 0 && (
        <div class="clash" role="status">
          <strong>{isAdmin ? 'This overlaps' : 'Dom already has plans then'}</strong>
          <ul>
            {clashes.map((other) => (
              <li key={other.id}>
                {other.kind === 'busy' ? 'Dom is busy' : other.title}, {describeWhen(other)}
                {other.tentative && ' (tentative)'}
              </li>
            ))}
          </ul>
        </div>
      )}
      <PeopleField people={event.people} typed={person} events={events} onChange={(people) => change({ people })} onType={setPerson} />
      <label>
        Where
        <input id="place" maxLength={LIMITS.place} value={event.place} onInput={(e) => change({ place: e.currentTarget.value })} />
      </label>
      <label>
        Notes
        <textarea id="notes" rows={2} maxLength={LIMITS.notes} value={event.notes} onInput={(e) => change({ notes: e.currentTarget.value })} />
      </label>
      <label class="switch">
        <input id="tentative" type="checkbox" checked={event.tentative} onChange={(e) => change({ tentative: e.currentTarget.checked })} />
        Tentative
      </label>
      {isAdmin && (
        <label class="switch">
          <input id="busy" type="checkbox" checked={event.busy} onChange={(e) => change({ busy: e.currentTarget.checked })} />
          <span>
            Private
            <small>Friends only see "Busy" and when it is.</small>
          </span>
        </label>
      )}
      {asksForEmail && (
        <label>
          Your email address (optional)
          <input id="email" type="email" placeholder="you@example.com" maxLength={LIMITS.email} autocomplete="email" aria-describedby="email-use" value={email} onInput={(e) => setEmail(e.currentTarget.value)} />
          <small id="email-use">Type your email here and you'll get an email later, when Dom accepts or declines this plan.</small>
        </label>
      )}
      <div class="submit">
        {error && <p class="error" role="alert">{error}</p>}
        {!isAdmin && (
          <div class="audience">
            <p role="status">
              {event.busy ? 'Only Dom sees the details. Everyone else sees "Busy".' : 'Anyone with the password may see this.'}
            </p>
            <button type="button" onClick={() => change({ busy: !event.busy })}>{event.busy ? 'Undo' : 'Make private'}</button>
          </div>
        )}
        <button type="submit" class="primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  )
}
