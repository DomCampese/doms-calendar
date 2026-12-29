import { useEffect, useState } from 'preact/hooks'
import { countVisitors, NOTHING, REPORT_DAYS, TRACKED, type Report, type Summary, type TrackedName } from '../shared/analytics'
import { addDays, formatDate, isoDate } from '../shared/dates'
import * as api from './api'
import { DailyChart } from './DailyChart'
import { POSTERS, usePageGround } from './posters'
import { Version } from './Version'
import './Analytics.css'

const NAMES = Object.keys(TRACKED) as TrackedName[]

function lastDays() {
  const now = new Date()
  const today = isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
  return Array.from({ length: REPORT_DAYS }, (_, i) => addDays(today, i + 1 - REPORT_DAYS))
}

export function Analytics() {
  const [days] = useState(lastDays)
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.loadReport(days[0]).then(setReport, (problem: Error) => setError(problem.message))
  }, [days])

  const { ground, text } = POSTERS[new Date().getMonth()]
  usePageGround(ground)
  return (
    <div class="analytics" style={{ '--ground': ground, '--ground-text': text }}>
      <header>
        <h1>Analytics</h1>
        <a class="button" href={import.meta.env.BASE_URL}>Back to the calendar</a>
      </header>
      <main aria-busy={!report && !error}>
        {error ? <p class="error" role="alert">{error}</p> : (
          <>
            <p>The last {REPORT_DAYS} days. A visitor is one browser, and your own visits aren't counted.</p>
            {NAMES.map((name) => <Section key={name} name={name} days={days} summary={report?.[name]} />)}
          </>
        )}
      </main>
      <Version />
    </div>
  )
}

function Section({ name, days, summary }: { name: TrackedName; days: string[]; summary?: Summary }) {
  const { title, details } = TRACKED[name]
  return (
    <section>
      <h2>{title}</h2>
      {summary ? (
        <>
          <dl class="totals">
            <div><dt>Total</dt><dd>{summary.total.toLocaleString('en-US')}</dd></div>
            <div><dt>Visitors</dt><dd>{summary.visitors.toLocaleString('en-US')}</dd></div>
          </dl>
          <DailyChart days={days} counts={summary.days} />
          <Details labels={details} summary={summary} />
          <DayTable days={days} counts={summary.days} />
        </>
      ) : (
        <div class="loading" aria-label="Loading" />
      )}
    </section>
  )
}

function Details({ labels, summary }: { labels: Record<string, string>; summary: Summary }) {
  const rows = Object.entries(labels)
    .map(([detail, label]) => ({ label, ...(summary.details[detail] ?? NOTHING) }))
    .sort((a, b) => b.total - a.total)
  const most = Math.max(1, rows[0].total)
  return (
    <ul class="details-chart">
      {rows.map(({ label, total, visitors }) => (
        <li key={label}>
          <span>{label} {total > 0 && <small>{countVisitors(visitors)}</small>}</span>
          <b>{total.toLocaleString('en-US')}</b>
          <i style={{ width: `${(total / most) * 100}%` }} />
        </li>
      ))}
    </ul>
  )
}

function DayTable({ days, counts }: { days: string[]; counts: Summary['days'] }) {
  return (
    <details>
      <summary>Show each day</summary>
      <table>
        <thead><tr><th>Day</th><th>Total</th><th>Visitors</th></tr></thead>
        <tbody>
          {days.toReversed().map((day) => (
            <tr key={day}>
              <th scope="row">{formatDate(day, { weekday: 'short', month: 'short', day: 'numeric' })}</th>
              <td>{counts[day]?.total ?? 0}</td>
              <td>{counts[day]?.visitors ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
