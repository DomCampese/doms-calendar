import { formatDate, formatTime } from '../shared/dates'
import { describeWhen, lastShownDate, overlaps, type CalendarEvent } from '../shared/events'
import { barClass } from './MonthGrid'
import { PosterArt, POSTERS } from './posters'

interface RowProps {
  event: CalendarEvent
  /** The row warns if its event overlaps one of these. */
  checkAgainst: CalendarEvent[]
  onEvent(event: CalendarEvent): void
}

const day = (date: string) => Number(date.slice(8))

export function AgendaRow({ event, checkAgainst, onEvent }: RowProps) {
  const clashes = checkAgainst.filter((other) => other.id !== event.id && overlaps(other, event))
  const lastDate = lastShownDate(event)
  const manyDays = lastDate !== event.startDate
  const detail = [
    manyDays ? describeWhen(event) : event.startTime && event.endTime && `${formatTime(event.startTime)} to ${formatTime(event.endTime)}`,
    event.people && `with ${event.people}`,
    event.place,
  ].filter(Boolean)
  return (
    <li>
      <button type="button" class="agenda-row" onClick={() => onEvent(event)}>
        <span class="agenda-date">
          <b>{day(event.startDate)}</b>
          {formatDate(event.startDate, { weekday: 'short' })}
        </span>
        <span class={barClass(event)}>
          <strong>{event.title}</strong>
          {detail.length > 0 && <span>{detail.join(' · ')}</span>}
          {event.tentative && <span>Not confirmed yet</span>}
          {clashes.length > 0 && (
            <span class="overlap-badge">Overlaps {clashes.length === 1 ? clashes[0].title : `${clashes.length} plans`}</span>
          )}
        </span>
      </button>
    </li>
  )
}

interface AgendaProps extends Omit<RowProps, 'event'> {
  events: CalendarEvent[]
  today: string
}

export function Agenda({ events, checkAgainst, today, onEvent }: AgendaProps) {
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
            <h2 style={{ background: POSTERS[month - 1].ground, color: POSTERS[month - 1].text }}>
              <PosterArt month={month} />
              <span>{formatDate(`${key}-01`, { month: 'long' })}</span>
            </h2>
            <ul>
              {monthEvents.map((event) => (
                <AgendaRow key={event.id} event={event} checkAgainst={checkAgainst} onEvent={onEvent} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
