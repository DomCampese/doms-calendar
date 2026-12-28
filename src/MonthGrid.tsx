import { formatDate, formatTime } from '../shared/dates'
import { isPrivate, type CalendarEvent } from '../shared/events'
import { layOutWeek, monthOf, shownOn, weeksOf, type Month } from '../shared/month'
import { Lock } from './Lock'
import './kinds.css'
import './MonthGrid.css'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MAX_LANES = 4

interface Props {
  month: Month
  today: string
  events: CalendarEvent[]
  onDay(date: string): void
  onEvent(event: CalendarEvent): void
}

export const barClass = (event: CalendarEvent) =>
  `bar kind-${event.kind}${event.tentative ? ' tentative' : ''}`

function Week({ week, month, today, events, onDay, onEvent }: Props & { week: string[] }) {
  const bars = layOutWeek(events, week)
  const hiddenBars = bars.filter((bar) => bar.lane >= MAX_LANES)
  const hiddenOn = (date: string) => hiddenBars.filter((bar) => shownOn(bar.event, date)).length
  return (
    <div class="week">
      {week.map((date, column) => {
        const outside = monthOf(date).month !== month.month
        const hidden = hiddenOn(date)
        return (
          <button
            key={date}
            type="button"
            class={`day${outside ? ' outside' : ''}${date < today ? ' past' : ''}`}
            style={{ gridColumn: column + 1 }}
            aria-current={date === today ? 'date' : undefined}
            aria-label={`${formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}, ${events.filter((e) => shownOn(e, date)).length} plans`}
            onClick={() => onDay(date)}
          >
            <span class="number">{Number(date.slice(8))}</span>
            {hidden > 0 && <span class="more">{hidden} more</span>}
          </button>
        )
      })}
      {bars
        .filter((bar) => bar.lane < MAX_LANES)
        .map(({ event, lane, column, span, startsHere, endsHere }) => (
          <button
            key={event.id}
            type="button"
            class={`${barClass(event)}${startsHere ? '' : ' continued'}${endsHere ? '' : ' continues'}`}
            style={{ gridColumn: `${column + 1} / span ${span}`, gridRow: lane + 2 }}
            onClick={() => onEvent(event)}
          >
            {isPrivate(event) && <Lock label="Private" />} {event.startTime && startsHere && <small>{formatTime(event.startTime)}</small>} {event.title}
          </button>
        ))}
    </div>
  )
}

export function MonthGrid(props: Props) {
  return (
    <div class="month">
      <div class="weekdays" aria-hidden="true">
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      {weeksOf(props.month).map((week) => (
        <Week key={week[0]} week={week} {...props} />
      ))}
    </div>
  )
}
