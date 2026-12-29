import { useState } from 'preact/hooks'
import type { Summary } from '../shared/analytics'
import { formatDate } from '../shared/dates'
import './DailyChart.css'

const NONE = { total: 0, visitors: 0 }

const shortDate = (day: string) => formatDate(day, { month: 'short', day: 'numeric' })

/** One column a day. Point at one, or slide a finger along, to read it. */
export function DailyChart({ days, counts }: { days: string[]; counts: Summary['days'] }) {
  const today = days[days.length - 1]
  const [picked, setPicked] = useState(today)
  const most = Math.max(1, ...days.map((day) => counts[day]?.total ?? 0))
  const { total, visitors } = counts[picked] ?? NONE

  function pick(e: PointerEvent & { currentTarget: HTMLElement }) {
    const { left, width } = e.currentTarget.getBoundingClientRect()
    const index = Math.floor(((e.clientX - left) / width) * days.length)
    setPicked(days[Math.min(days.length - 1, Math.max(0, index))])
  }

  return (
    <div class="daily" aria-hidden="true">
      <p>
        <b>{total}</b> from {visitors} {visitors === 1 ? 'visitor' : 'visitors'},{' '}
        {picked === today ? 'today' : formatDate(picked, { weekday: 'long', month: 'short', day: 'numeric' })}
      </p>
      <div class="plot">
        <span class="most">{most}</span>
        <div class="columns" onPointerDown={pick} onPointerMove={pick} onPointerLeave={(e) => e.pointerType === 'mouse' && setPicked(today)}>
          {days.map((day) => (
            <span key={day} class={day === picked ? 'picked' : undefined}>
              <i style={{ height: `${((counts[day]?.total ?? 0) / most) * 100}%` }} />
            </span>
          ))}
        </div>
      </div>
      <div class="ends"><span>{shortDate(days[0])}</span><span>Today</span></div>
    </div>
  )
}
