import type { CalendarEvent, EventInput, Feedback, Kind, Proposal } from '../shared/events'

interface PlanRow {
  id: string
  title: string
  kind: Kind
  start_date: string
  end_date: string
  start_time: string | null
  end_time: string | null
  people: string
  place: string
  notes: string
  tentative: number
  busy: number
}

interface ProposalRow extends PlanRow {
  proposer: string
  email: string | null
  created_at: string
}

const planFrom = (row: PlanRow) => ({
  id: row.id,
  title: row.title,
  kind: row.kind,
  startDate: row.start_date,
  endDate: row.end_date,
  startTime: row.start_time,
  endTime: row.end_time,
  people: row.people,
  place: row.place,
  notes: row.notes,
  tentative: row.tentative === 1,
  busy: row.busy === 1,
})

const PLAN_COLUMNS =
  'title, kind, start_date, end_date, start_time, end_time, people, place, notes, tentative, busy'

const planValues = (e: EventInput) => [
  e.title,
  e.kind,
  e.startDate,
  e.endDate,
  e.startTime,
  e.endTime,
  e.people,
  e.place,
  e.notes,
  Number(e.tentative),
  Number(e.busy),
]

export async function listEvents(db: D1Database): Promise<CalendarEvent[]> {
  const { results } = await db
    .prepare('SELECT * FROM events ORDER BY start_date, start_time')
    .all<PlanRow>()
  return results.map(planFrom)
}

export async function addEvent(db: D1Database, event: EventInput): Promise<CalendarEvent> {
  const id = crypto.randomUUID()
  await db
    .prepare(`INSERT INTO events (id, ${PLAN_COLUMNS}) VALUES (?${', ?'.repeat(11)})`)
    .bind(id, ...planValues(event))
    .run()
  return { id, ...event }
}

export async function updateEvent(db: D1Database, id: string, event: EventInput) {
  const { meta } = await db
    .prepare(`UPDATE events SET (${PLAN_COLUMNS}) = (?${', ?'.repeat(10)}) WHERE id = ?`)
    .bind(...planValues(event), id)
    .run()
  return meta.changes > 0
}

export const deleteEvent = (db: D1Database, id: string) =>
  db.prepare('DELETE FROM events WHERE id = ?').bind(id).run()

const proposalFrom = (row: ProposalRow): Proposal => ({
  ...planFrom(row),
  proposer: row.proposer,
  email: row.email,
  createdAt: row.created_at,
})

export async function listPending(db: D1Database): Promise<Proposal[]> {
  const { results } = await db
    .prepare(`SELECT * FROM proposals WHERE state = 'pending' ORDER BY created_at`)
    .all<ProposalRow>()
  return results.map(proposalFrom)
}

export const addProposal = (
  db: D1Database,
  proposer: string,
  email: string | null,
  plan: EventInput,
) =>
  db
    .prepare(
      `INSERT INTO proposals (id, proposer, email, created_at, ${PLAN_COLUMNS}) VALUES (?${', ?'.repeat(14)})`,
    )
    .bind(crypto.randomUUID(), proposer, email, new Date().toISOString(), ...planValues(plan))
    .run()

/**
 * Returns null if the proposal was already answered, for example in another tab.
 * The email address is deleted here, so the caller has the only copy.
 */
export async function approveProposal(db: D1Database, id: string, event: EventInput) {
  const [asked, added] = await db.batch<{ email: string | null }>([
    db.prepare('SELECT email FROM proposals WHERE id = ?').bind(id),
    db
      .prepare(
        `INSERT INTO events (id, ${PLAN_COLUMNS}) SELECT ?${', ?'.repeat(11)}
         WHERE EXISTS (SELECT 1 FROM proposals WHERE id = ? AND state = 'pending')`,
      )
      .bind(crypto.randomUUID(), ...planValues(event), id),
    db
      .prepare(`UPDATE proposals SET state = 'approved', email = NULL WHERE id = ? AND state = 'pending'`)
      .bind(id),
  ])
  return added.meta.changes > 0 ? { email: asked.results[0].email } : null
}

/** Returns null if the proposal was already answered. Deletes the email address, like approveProposal. */
export async function declineProposal(db: D1Database, id: string) {
  const [asked, declined] = await db.batch<ProposalRow>([
    db.prepare('SELECT * FROM proposals WHERE id = ?').bind(id),
    db
      .prepare(`UPDATE proposals SET state = 'declined', email = NULL WHERE id = ? AND state = 'pending'`)
      .bind(id),
  ])
  return declined.meta.changes > 0 ? proposalFrom(asked.results[0]) : null
}

interface FeedbackRow {
  id: string
  created_at: string
  name: string
  happy: number
  note: string
}

export async function listFeedback(db: D1Database): Promise<Feedback[]> {
  const { results } = await db
    .prepare('SELECT * FROM feedback ORDER BY created_at DESC')
    .all<FeedbackRow>()
  return results.map(({ id, created_at, name, happy, note }) => ({
    id,
    createdAt: created_at,
    name,
    happy: happy === 1,
    note,
  }))
}

export const addFeedback = (db: D1Database, name: string, happy: boolean, note: string) =>
  db
    .prepare('INSERT INTO feedback (id, created_at, name, happy, note) VALUES (?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), new Date().toISOString(), name, Number(happy), note)
    .run()

export const deleteFeedback = (db: D1Database, id: string) =>
  db.prepare('DELETE FROM feedback WHERE id = ?').bind(id).run()
