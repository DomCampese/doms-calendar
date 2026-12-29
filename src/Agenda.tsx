import { formatDate, formatTime, isoDate } from '../shared/dates'
import { clashesWith, describeWhen, isPrivate, lastShownDate, type CalendarEvent } from '../shared/events'
import { Lock } from './Lock'
import { barClass } from './MonthGrid'
import { PosterArt, POSTERS } from './posters'
import { VoteButtons } from './VoteButtons'
import './Agenda.css'

interface RowProps {
  event: CalendarEvent
  /** The whole calendar, to find what this event overlaps. */
  events: CalendarEvent[]
  onEvent(event: CalendarEvent): void
  onVoted(id: string, likes: number): void
}

const day = (date: string) => Number(date.slice(8))

function describeClashes([first, ...others]: CalendarEvent[]) {
  if (others.length > 0) return `${others.length + 1} plans`
  return first.kind === 'busy' ? 'a busy time' : first.title
}

export function AgendaRow({ event, events, onEvent, onVoted }: RowProps) {
  const clashes = clashesWith(event, events)
  const lastDate = lastShownDate(event)
  const manyDays = lastDate !== event.startDate
  const detail = [
    manyDays ? describeWhen(event) : event.startTime && event.endTime && `${formatTime(event.startTime)} to ${formatTime(event.endTime)}`,
    event.people && `with ${event.people}`,
    event.place,
  ].filter(Boolean)
  return (
    <li class="agenda-item">
      <button type="button" class="agenda-row" onClick={() => onEvent(event)}>
        <span class="agenda-date">
          <b>{day(event.startDate)}</b>
          {formatDate(event.startDate, { weekday: 'short' })}
        </span>
        <span class={barClass(event)}>
          <strong>{event.title}</strong>
          {detail.length > 0 && <span>{detail.join(' · ')}</span>}
          {event.proposer && <span>Suggested by {event.proposer}</span>}
          {event.tentative && <span>Tentative</span>}
          {isPrivate(event) && <span><Lock /> Private</span>}
          {clashes.length > 0 && (
            <span class="overlap-badge">Overlaps {describeClashes(clashes)}</span>
          )}
        </span>
      </button>
      {!event.busy && <VoteButtons event={event} onVoted={onVoted} />}
    </li>
  )
}

function MonthHeading({ month }: { month: number }) {
  const { ground, text } = POSTERS[month - 1]
  return (
    <h2 style={{ background: ground, color: text }}>
      <PosterArt month={month} />
      <span>{formatDate(isoDate(2000, month, 1), { month: 'long' })}</span>
    </h2>
  )
}

const SKELETON_ROWS = 6

export function AgendaSkeleton({ month }: { month: number }) {
  return (
    <div class="agenda skeleton" aria-hidden="true">
      <MonthHeading month={month} />
      <ul>
        {Array.from({ length: SKELETON_ROWS }, (_, i) => (
          <li key={i} class="agenda-row"><i /><i /></li>
        ))}
      </ul>
    </div>
  )
}

interface AgendaProps extends Omit<RowProps, 'event'> {
  today: string
}

export function Agenda({ events, today, onEvent, onVoted }: AgendaProps) {
  const byMonth = Map.groupBy(
    events.filter((event) => lastShownDate(event) >= today),
    // A trip already under way is listed in the current month.
    (event) => (event.startDate < today ? today : event.startDate).slice(0, 7),
  )
  if (byMonth.size === 0) return <p class="empty">Nothing planned yet. Pick a date and suggest something.</p>
  return (
    <div class="agenda">
      {[...byMonth].map(([key, monthEvents]) => {
        const month = Number(key.slice(5))
        return (
          <section key={key}>
            <MonthHeading month={month} />
            <ul>
              {monthEvents.map((event) => (
                <AgendaRow key={event.id} event={event} events={events} onEvent={onEvent} onVoted={onVoted} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
