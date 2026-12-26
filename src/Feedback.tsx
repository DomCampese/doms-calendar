import { useEffect, useState } from 'preact/hooks'
import { LIMITS, type Feedback } from '../shared/events'
import * as api from './api'

const Face = ({ happy }: { happy: boolean }) => (
  <svg class="face" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="8.5" />
    <path d={happy ? 'M6 12q4 4 8 0M7 7.5v.5M13 7.5v.5' : 'M6 14q4-4 8 0M7 7.5v.5M13 7.5v.5'} />
  </svg>
)

const moodLabel = (happy: boolean) => (happy ? 'Good' : 'Not good')

export function FeedbackForm({ proposer }: { proposer: string }) {
  const [happy, setHappy] = useState<boolean | null>(null)
  const [note, setNote] = useState('')
  const [state, setState] = useState<'open' | 'sending' | 'sent'>('open')
  const [error, setError] = useState('')

  async function send(e: SubmitEvent) {
    e.preventDefault()
    if (happy === null) return
    setState('sending')
    setError('')
    try {
      await api.sendFeedback(proposer, happy, note)
      setState('sent')
    } catch (problem) {
      setError((problem as Error).message)
      setState('open')
    }
  }

  if (state === 'sent') return <p class="feedback" role="status">Thanks. Dom will see it.</p>
  return (
    <form class="feedback" onSubmit={send}>
      <div class="moods" role="group" aria-labelledby="feedback-question">
        <span id="feedback-question">How's the calendar working for you?</span>
        {[true, false].map((mood) => (
          <button key={String(mood)} type="button" aria-pressed={happy === mood} onClick={() => setHappy(mood)}>
            <Face happy={mood} />{moodLabel(mood)}
          </button>
        ))}
      </div>
      {happy !== null && (
        <>
          <label>
            Note (optional)
            <textarea rows={2} maxLength={LIMITS.feedback} value={note} onInput={(e) => setNote(e.currentTarget.value)} />
            <small>Dom will see this is from {proposer}.</small>
          </label>
          {error && <p class="error" role="alert">{error}</p>}
          <button type="submit" disabled={state === 'sending'}>Send feedback</button>
        </>
      )}
    </form>
  )
}

export function FeedbackList() {
  const [list, setList] = useState<Feedback[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.loadFeedback().then(setList, (problem: Error) => setError(problem.message))
  }, [])

  async function resolve(id: string) {
    try {
      await api.deleteFeedback(id)
      setError('')
      setList((old) => old!.filter((entry) => entry.id !== id))
    } catch (problem) {
      setError((problem as Error).message)
    }
  }

  const problem = error && <p class="error" role="alert">{error}</p>
  if (!list) return problem || <p>Loading…</p>
  if (list.length === 0) return <p>Nothing to read. Friends can leave feedback after they suggest a plan.</p>
  const good = list.filter((entry) => entry.happy).length
  return (
    <>
      {problem}
      <p>{good} good, {list.length - good} not good</p>
      <ul class="feedback-list">
        {list.map((entry) => <FeedbackEntry key={entry.id} entry={entry} onResolve={() => resolve(entry.id)} />)}
      </ul>
    </>
  )
}

function FeedbackEntry({ entry, onResolve }: { entry: Feedback; onResolve(): Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const { happy, name, note, createdAt } = entry
  return (
    <li>
      <Face happy={happy} />
      <div>
        <strong>{moodLabel(happy)}</strong>{name && `, ${name}`}{' '}
        <time dateTime={createdAt}>
          {new Date(createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </time>
        {note && <p class="notes">{note}</p>}
      </div>
      {confirming
        ? <button type="button" class="danger" onClick={() => void onResolve()}>Delete it</button>
        : <button type="button" onClick={() => setConfirming(true)}>Resolve</button>}
    </li>
  )
}
