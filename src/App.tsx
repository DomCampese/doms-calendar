import { useCallback, useEffect, useState } from 'preact/hooks'
import type { DetailOf } from '../shared/analytics'
import { formatDate, isoDate } from '../shared/dates'
import {
  byStart,
  clashesWith,
  describeWhen,
  isPrivate,
  LIMITS,
  overlaps,
  type CalendarEvent,
  type EventInput,
  type Proposal,
} from '../shared/events'
import { monthOf, shiftMonth, shownOn } from '../shared/month'
import * as api from './api'
import { Agenda, AgendaRow, AgendaSkeleton } from './Agenda'
import { Confetti } from './Confetti'
import { Dialog } from './Dialog'
import { blankEvent, EventForm } from './EventForm'
import { IdeaForm, IdeaList } from './Ideas'
import { KIND_LABELS, LEGEND } from './kinds'
import { Login } from './Login'
import { MonthGrid } from './MonthGrid'
import { PosterArt, POSTERS, usePageGround } from './posters'
import { ShareButton } from './ShareButton'
import { track, usePageView } from './track'
import { Version } from './Version'
import { VoteButtons } from './VoteButtons'
import './clash.css'
import './kinds.css'
import './App.css'

type Panel =
  | { name: 'day'; date: string }
  | { name: 'event'; event: CalendarEvent }
  | { name: 'form'; start: EventInput; editingId?: string; proposal?: Proposal }
  | { name: 'proposals' }
  | { name: 'ideas' }
  | { name: 'sent'; proposer: string; emailed: boolean }
  | { name: 'missing' }

const PROPOSALS_HASH = '#proposals'
const PLAN_HASH = '#plan-'

function localToday() {
  const now = new Date()
  return isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

const asInput = ({ kind, ...event }: CalendarEvent): EventInput => ({
  ...event,
  kind: kind === 'busy' ? 'other' : kind,
})

const fromProposal = (proposal: Proposal): EventInput => ({
  ...proposal,
  people: proposal.people || proposal.proposer,
})

export function App() {
  const [today, setToday] = useState(localToday)
  const [month, setMonth] = useState(() => monthOf(localToday()))
  const [view, setView] = useState<'month' | 'list'>('month')
  const [signedIn, setSignedIn] = useState(api.hasSession)
  const [calendar, setCalendar] = useState<api.Calendar | null>(null)
  const [error, setError] = useState('')
  const [panel, setPanel] = useState<Panel | null>(null)
  /** How many plans the admin has added. Each one restarts the confetti. */
  const [added, setAdded] = useState(0)
  const closePanel = () => setPanel(null)

  const signOut = useCallback(() => {
    api.endSession()
    setCalendar(null)
    setPanel(null)
    setSignedIn(false)
  }, [])

  const refresh = useCallback(async () => {
    setToday(localToday())
    try {
      setCalendar(await api.loadCalendar())
      setError('')
    } catch (problem) {
      if (problem instanceof api.ApiError && problem.status === 401) signOut()
      else setError((problem as Error).message)
    }
  }, [signOut])

  useEffect(() => {
    if (!signedIn) return
    void refresh()
    const reload = () => void refresh()
    window.addEventListener('focus', reload)
    // A link opened while the calendar is already open only changes the hash.
    window.addEventListener('hashchange', reload)
    return () => {
      window.removeEventListener('focus', reload)
      window.removeEventListener('hashchange', reload)
    }
  }, [signedIn, refresh])

  const role = calendar?.role ?? api.sessionRole()
  useEffect(() => {
    if (!calendar) return
    const { hash } = location
    if (hash.startsWith(PLAN_HASH)) {
      const event = calendar.events.find((e) => e.id === hash.slice(PLAN_HASH.length))
      if (event) setMonth(monthOf(event.startDate))
      if (event) void track('plan-opened', 'link')
      setPanel(event ? { name: 'event', event } : { name: 'missing' })
    } else if (hash === PROPOSALS_HASH && calendar.role === 'admin') setPanel({ name: 'proposals' })
    else return
    history.replaceState(null, '', location.pathname)
  }, [calendar])

  usePageView(signedIn ? 'calendar' : 'login')
  usePageGround(POSTERS[(signedIn ? month : monthOf(today)).month - 1].ground)
  if (!signedIn) return <Login month={monthOf(today).month} onDone={() => setSignedIn(true)} />

  const poster = POSTERS[month.month - 1]
  const events = calendar?.events ?? []
  const proposals = calendar?.proposals ?? []
  const isAdmin = role === 'admin'
  const addLabel = isAdmin ? 'Add a plan' : 'Suggest a plan'
  function openForm(date: string) {
    void track('action', 'start-suggestion')
    setPanel({ name: 'form', start: blankEvent(date) })
  }
  const openEventFrom = (place: DetailOf<'plan-opened'>) => (event: CalendarEvent) => {
    void track('plan-opened', place)
    setPanel({ name: 'event', event })
  }
  function openDay(date: string) {
    void track('action', 'open-day')
    setPanel({ name: 'day', date })
  }
  function changeView(next: typeof view) {
    void track('action', next === 'list' ? 'show-list' : 'show-month')
    setView(next)
  }
  function changeMonth(next: typeof month) {
    void track('action', 'change-month')
    setMonth(next)
  }
  /** An open plan is a copy from when it was opened, so its likes can be out of date. */
  const latest = (event: CalendarEvent) => events.find((e) => e.id === event.id) ?? event
  const showLikes = (id: string, likes: number) =>
    setCalendar((shown) => shown && { ...shown, events: shown.events.map((e) => (e.id === id ? { ...e, likes } : e)) })
  const firstDay = isoDate(month.year, month.month, 1)
  const inThisMonth = monthOf(today).month === month.month && monthOf(today).year === month.year

  async function submit(form: Extract<Panel, { name: 'form' }>, event: EventInput, proposer: string, email: string) {
    if (form.proposal) await api.approve(form.proposal.id, event)
    else if (form.editingId) await api.saveEvent(form.editingId, event)
    else if (isAdmin) await api.addEvent(event)
    else {
      await api.propose(proposer, email, event)
      void track('action', 'send-suggestion')
    }
    await refresh()
    if (isAdmin && !form.editingId) setAdded((count) => count + 1)
    setPanel(isAdmin ? null : { name: 'sent', proposer, emailed: email !== '' })
  }

  return (
    <div class="page" data-view={view} style={{ '--ground': poster.ground, '--ground-text': poster.text }}>
      <header class="top">
        <h1>Dom's Calendar {isAdmin && <span class="admin-tag">Admin</span>}</h1>
        <div class="views" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'month'} onClick={() => changeView('month')}>Month</button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => changeView('list')}>List</button>
        </div>
        {proposals.length > 0 && (
          <button type="button" class="plain" onClick={() => setPanel({ name: 'proposals' })}>
            {proposals.length === 1 ? '1 proposal' : `${proposals.length} proposals`}
          </button>
        )}
        {isAdmin && <a class="button plain" href="https://resend.com/emails" target="_blank" rel="noreferrer">Resend</a>}
        {isAdmin && <button type="button" class="plain" onClick={() => setPanel({ name: 'ideas' })}>Ideas</button>}
        {isAdmin && <a class="button plain" href={`${import.meta.env.BASE_URL}analytics/`}>Analytics</a>}
        <ShareButton class="plain" title="Make plans with Dom" path="about/" onShare={() => void track('action', 'share-calendar')} />
        <button type="button" class="plain" onClick={signOut}>Sign out</button>
        <button type="button" class="primary" disabled={!calendar} onClick={() => openForm(inThisMonth || view === 'list' ? today : firstDay)}>{addLabel}</button>
      </header>

      {error && <p class="error banner" role="alert">{error} <button type="button" onClick={() => void refresh()}>Try again</button></p>}

      <main class="sheet" aria-busy={!calendar && !error}>
        <div class="month-view">
          <div class="poster">
            <PosterArt month={month.month} />
            <h2 aria-live="polite">
              {formatDate(firstDay, { month: 'long' })} <span>{month.year}</span>
            </h2>
            <nav aria-label="Change month">
              <button type="button" onClick={() => changeMonth(shiftMonth(month, -1))}>
                {formatDate(isoDate(2000, shiftMonth(month, -1).month, 1), { month: 'short' })}
              </button>
              <button type="button" disabled={inThisMonth} onClick={() => changeMonth(monthOf(today))}>Today</button>
              <button type="button" onClick={() => changeMonth(shiftMonth(month, 1))}>
                {formatDate(isoDate(2000, shiftMonth(month, 1).month, 1), { month: 'short' })}
              </button>
            </nav>
          </div>
          <MonthGrid month={month} today={today} events={events} onDay={openDay} onEvent={openEventFrom('month')} />
        </div>
        <div class="list-view">
          {calendar
            ? <Agenda events={events} today={today} onEvent={openEventFrom('list')} onVoted={showLikes} />
            : !error && <AgendaSkeleton month={monthOf(today).month} />}
        </div>
        <footer>
          <ul class="legend">
            {LEGEND.map((kind) => (
              <li key={kind}><i class={`bar kind-${kind}`} />{KIND_LABELS[kind]}</li>
            ))}
            <li><i class="bar kind-out tentative" />Tentative</li>
          </ul>
        </footer>
      </main>
      <Version />

      {added > 0 && <Confetti key={added} />}

      {panel?.name === 'day' && (
        <Dialog key={panel.date} title={formatDate(panel.date, { weekday: 'long', month: 'long', day: 'numeric' })} onClose={closePanel}>
          {events.some((e) => shownOn(e, panel.date)) ? (
            <ul class="day-list">
              {events.filter((e) => shownOn(e, panel.date)).sort(byStart).map((event) => (
                <AgendaRow key={event.id} event={event} events={events} onEvent={openEventFrom('day')} onVoted={showLikes} />
              ))}
            </ul>
          ) : (
            <p>Nothing planned.</p>
          )}
          {(isAdmin || panel.date >= today) && (
            <button type="button" class="primary" onClick={() => openForm(panel.date)}>{addLabel}</button>
          )}
        </Dialog>
      )}

      {panel?.name === 'event' && (
        <Dialog key={panel.event.id} title={panel.event.title} onClose={closePanel}>
          <EventCard event={panel.event} />
          <Clashes events={clashesWith(panel.event, events)} onEvent={openEventFrom('overlap')} />
          <div class="plan-actions">
            <div class="actions">
              {isAdmin && (
                <button
                  type="button"
                  class="primary"
                  onClick={() => setPanel({ name: 'form', start: asInput(panel.event), editingId: panel.event.id })}
                >
                  Edit
                </button>
              )}
              {!panel.event.busy && <ShareButton title={panel.event.title} path={PLAN_HASH + panel.event.id} onShare={() => void track('action', 'share-plan')} />}
              {isAdmin && (
                <DeleteButton
                  id={panel.event.id}
                  onDeleted={async () => {
                    await refresh()
                    closePanel()
                  }}
                />
              )}
            </div>
            {!panel.event.busy && <VoteButtons event={latest(panel.event)} onVoted={showLikes} />}
          </div>
        </Dialog>
      )}

      {panel?.name === 'missing' && (
        <Dialog key="missing" title="Plan not found" onClose={closePanel}>
          <p>It may have been deleted.</p>
          <button type="button" class="primary" onClick={closePanel}>See the calendar</button>
        </Dialog>
      )}

      {panel?.name === 'form' && calendar && role && (
        <Dialog
          key={`form-${panel.editingId ?? panel.proposal?.id ?? 'new'}`}
          title={panel.proposal ? `Approve ${panel.proposal.proposer}'s plan` : panel.editingId ? 'Edit plan' : addLabel}
          onClose={closePanel}
        >
          {!isAdmin && <p>Dom gets an email. Your plan shows up here once it's approved.</p>}
          <EventForm
            role={role}
            start={panel.start}
            events={events}
            editingId={panel.editingId}
            asksForEmail={!isAdmin && calendar.emailsFriends}
            submitLabel={panel.proposal ? 'Approve' : panel.editingId ? 'Save' : isAdmin ? 'Add' : 'Send to Dom'}
            onSubmit={(event, proposer, email) => submit(panel, event, proposer, email)}
          />
        </Dialog>
      )}

      {panel?.name === 'proposals' && (
        <Dialog key="proposals" title="Proposals" onClose={closePanel}>
          {proposals.length === 0 && <p>Nothing waiting for an answer.</p>}
          {proposals.map((proposal) => (
            <ProposalCard
              key={proposal.id}
              proposal={proposal}
              clashes={events.filter((event) => overlaps(event, proposal))}
              onApprove={() => setPanel({ name: 'form', start: fromProposal(proposal), proposal })}
              onAnswered={refresh}
            />
          ))}
        </Dialog>
      )}

      {panel?.name === 'sent' && (
        <Dialog key="sent" title="Sent to Dom" onClose={closePanel}>
          <Confetti />
          <p>
            {panel.emailed
              ? "You'll get an email when Dom accepts or declines it. If it's accepted, it also shows up on the calendar."
              : "It will appear on the calendar once it's approved."}
          </p>
          <button type="button" class="primary" onClick={closePanel}>Done</button>
          <IdeaForm proposer={panel.proposer} />
        </Dialog>
      )}

      {panel?.name === 'ideas' && (
        <Dialog key="ideas" title="Ideas" onClose={closePanel}>
          <IdeaList />
        </Dialog>
      )}
    </div>
  )
}

function Clashes({ events, onEvent }: { events: CalendarEvent[]; onEvent?(event: CalendarEvent): void }) {
  if (events.length === 0) return null
  return (
    <div class="clash">
      <strong>This overlaps</strong>
      <ul>
        {events.map((e) => (
          <li key={e.id}>
            {onEvent
              ? <button type="button" onClick={() => onEvent(e)}><u>{e.title}</u>, {describeWhen(e)}</button>
              : <>{e.title}, {describeWhen(e)}</>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function EventCard({ event }: { event: Omit<CalendarEvent, 'likes'> }) {
  return (
    <dl class="details">
      <dt>When</dt>
      <dd>{describeWhen(event)}{event.tentative && ' (tentative)'}</dd>
      {event.kind !== 'busy' && <><dt>Type</dt><dd>{KIND_LABELS[event.kind]}</dd></>}
      {event.people && <><dt>With</dt><dd>{event.people}</dd></>}
      {event.place && <><dt>Where</dt><dd>{event.place}</dd></>}
      {event.proposer && <><dt>Suggested by</dt><dd>{event.proposer}</dd></>}
      {event.notes && <><dt>Notes</dt><dd class="notes">{event.notes}</dd></>}
      {isPrivate(event) && <><dt>Private</dt><dd>Friends only see "Busy" and when it is</dd></>}
    </dl>
  )
}

// Friends would only see "Busy" at a private plan's link.
function DeleteButton({ id, onDeleted }: { id: string; onDeleted(): Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  async function remove() {
    try {
      await api.deleteEvent(id)
      await onDeleted()
    } catch (problem) {
      setError((problem as Error).message)
    }
  }
  return (
    <>
      {confirming
        ? <button type="button" class="danger" onClick={() => void remove()}>Yes, delete it</button>
        : <button type="button" onClick={() => setConfirming(true)}>Delete</button>}
      {error && <p class="error" role="alert">{error}</p>}
    </>
  )
}

interface ProposalProps {
  proposal: Proposal
  clashes: CalendarEvent[]
  onApprove(): void
  onAnswered(): Promise<void>
}

function ProposalCard({ proposal, clashes, onApprove, onAnswered }: ProposalProps) {
  const [error, setError] = useState('')
  const [reason, setReason] = useState('')
  const [declining, setDeclining] = useState(false)
  async function decline() {
    try {
      await api.decline(proposal.id, reason)
      await onAnswered()
    } catch (problem) {
      setError((problem as Error).message)
    }
  }
  return (
    <article class="proposal">
      <h3>{proposal.title}</h3>
      {proposal.email && <p>Your answer will be emailed to {proposal.email}.</p>}
      <EventCard event={proposal} />
      <Clashes events={clashes} />
      {error && <p class="error" role="alert">{error}</p>}
      {declining ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void decline()
          }}
        >
          <label>
            Reason (optional)
            <textarea rows={2} autofocus maxLength={LIMITS.reason} value={reason} onInput={(e) => setReason(e.currentTarget.value)} />
          </label>
          <div class="actions">
            <button type="submit" class="danger">Decline and email</button>
            <button type="button" onClick={() => setDeclining(false)}>Back</button>
          </div>
        </form>
      ) : (
        <div class="actions">
          <button type="button" class="primary" onClick={onApprove}>Review and approve</button>
          <button type="button" onClick={() => (proposal.email ? setDeclining(true) : void decline())}>Decline</button>
        </div>
      )}
    </article>
  )
}
