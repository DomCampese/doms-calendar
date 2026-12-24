import type { CalendarEvent, EventDetails, EventInput, Kind, Proposal, SentEmail } from '../shared/events'

interface DetailsRow {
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
}

interface EventRow extends DetailsRow {
  tentative: number
  busy: number
}

interface ProposalRow extends DetailsRow {
  proposer: string
  email: string | null
  created_at: string
}

const detailsFrom = (row: DetailsRow) => ({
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
})

const DETAIL_COLUMNS =
  'title, kind, start_date, end_date, start_time, end_time, people, place, notes'
const EVENT_COLUMNS = `${DETAIL_COLUMNS}, tentative, busy`

const detailValues = (e: EventDetails) => [
  e.title,
  e.kind,
  e.startDate,
  e.endDate,
  e.startTime,
  e.endTime,
  e.people,
  e.place,
  e.notes,
]
const eventValues = (e: EventInput) => [...detailValues(e), Number(e.tentative), Number(e.busy)]

export async function listEvents(db: D1Database): Promise<CalendarEvent[]> {
  const { results } = await db
    .prepare('SELECT * FROM events ORDER BY start_date, start_time')
    .all<EventRow>()
  return results.map((row) => ({
    ...detailsFrom(row),
    tentative: row.tentative === 1,
    busy: row.busy === 1,
  }))
}

export async function addEvent(db: D1Database, event: EventInput): Promise<CalendarEvent> {
  const id = crypto.randomUUID()
  await db
    .prepare(`INSERT INTO events (id, ${EVENT_COLUMNS}) VALUES (?${', ?'.repeat(11)})`)
    .bind(id, ...eventValues(event))
    .run()
  return { id, ...event }
}

export async function updateEvent(db: D1Database, id: string, event: EventInput) {
  const { meta } = await db
    .prepare(`UPDATE events SET (${EVENT_COLUMNS}) = (?${', ?'.repeat(10)}) WHERE id = ?`)
    .bind(...eventValues(event), id)
    .run()
  return meta.changes > 0
}

export const deleteEvent = (db: D1Database, id: string) =>
  db.prepare('DELETE FROM events WHERE id = ?').bind(id).run()

const proposalFrom = (row: ProposalRow): Proposal => ({
  ...detailsFrom(row),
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
  details: EventDetails,
) =>
  db
    .prepare(
      `INSERT INTO proposals (id, proposer, email, created_at, ${DETAIL_COLUMNS}) VALUES (?${', ?'.repeat(12)})`,
    )
    .bind(crypto.randomUUID(), proposer, email, new Date().toISOString(), ...detailValues(details))
    .run()

/**
 * Returns null if the proposal was already answered, for example in another tab.
 * The email address is deleted here, so the caller has the only copy.
 */
export async function approveProposal(db: D1Database, id: string, event: EventInput) {
  const [asked, added] = await db.batch<ProposalRow>([
    db.prepare('SELECT * FROM proposals WHERE id = ?').bind(id),
    db
      .prepare(
        `INSERT INTO events (id, ${EVENT_COLUMNS}) SELECT ?${', ?'.repeat(11)}
         WHERE EXISTS (SELECT 1 FROM proposals WHERE id = ? AND state = 'pending')`,
      )
      .bind(crypto.randomUUID(), ...eventValues(event), id),
    db
      .prepare(`UPDATE proposals SET state = 'approved', email = NULL WHERE id = ? AND state = 'pending'`)
      .bind(id),
  ])
  return added.meta.changes > 0 ? proposalFrom(asked.results[0]) : null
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

export const addSentEmail = (db: D1Database, email: Omit<SentEmail, 'id' | 'sentAt'>) =>
  db
    .prepare('INSERT INTO emails (id, sent_at, recipient, subject, text, error) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), new Date().toISOString(), email.recipient, email.subject, email.text, email.error)
    .run()

export async function listSentEmails(db: D1Database): Promise<SentEmail[]> {
  const { results } = await db
    .prepare('SELECT id, sent_at AS sentAt, recipient, subject, text, error FROM emails ORDER BY sent_at DESC LIMIT 100')
    .all<SentEmail>()
  return results
}
