import { useEffect, useState } from 'preact/hooks'
import { LIMITS, type Idea } from '../shared/events'
import * as api from './api'
import { track } from './track'
import './Ideas.css'

const focus = (box: HTMLTextAreaElement | null) => box?.focus()

export function IdeaForm({ proposer }: { proposer: string }) {
  const [text, setText] = useState('')
  const [state, setState] = useState<'closed' | 'open' | 'sending' | 'sent'>('closed')
  const [error, setError] = useState('')

  async function send(e: SubmitEvent) {
    e.preventDefault()
    setState('sending')
    setError('')
    try {
      await api.sendIdea(proposer, text)
      void track('action', 'send-idea')
      setState('sent')
    } catch (problem) {
      setError((problem as Error).message)
      setState('open')
    }
  }

  if (state === 'sent') return <p class="idea" role="status">Thanks. Dom will see it.</p>
  if (state === 'closed') {
    return (
      <div class="idea">
        <button type="button" class="plain" onClick={() => setState('open')}>Got an idea for the calendar?</button>
      </div>
    )
  }
  return (
    <form class="idea" onSubmit={send}>
      <label>
        Your idea for the calendar
        <textarea ref={focus} rows={3} required maxLength={LIMITS.idea} value={text} onInput={(e) => setText(e.currentTarget.value)} />
        <small>Dom will see this is from {proposer}.</small>
      </label>
      {error && <p class="error" role="alert">{error}</p>}
      <button type="submit" disabled={state === 'sending'}>Send idea</button>
    </form>
  )
}

export function IdeaList() {
  const [list, setList] = useState<Idea[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.loadIdeas().then(setList, (problem: Error) => setError(problem.message))
  }, [])

  async function resolve(id: string) {
    try {
      await api.deleteIdea(id)
      setError('')
      setList((old) => old!.filter((idea) => idea.id !== id))
    } catch (problem) {
      setError((problem as Error).message)
    }
  }

  const problem = error && <p class="error" role="alert">{error}</p>
  if (!list) return problem || <p>Loading…</p>
  if (list.length === 0) return <p>No ideas waiting. Friends can send one after they suggest a plan.</p>
  return (
    <>
      {problem}
      <ul class="ideas">
        {list.map((idea) => <IdeaRow key={idea.id} idea={idea} onResolve={() => resolve(idea.id)} />)}
      </ul>
    </>
  )
}

function IdeaRow({ idea: { name, text, createdAt }, onResolve }: { idea: Idea; onResolve(): Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  return (
    <li>
      <div>
        <p class="notes">{text}</p>
        <small>
          {name && `${name}, `}
          <time dateTime={createdAt}>
            {new Date(createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </time>
        </small>
      </div>
      {confirming
        ? <button type="button" class="danger" onClick={() => void onResolve()}>Delete it</button>
        : <button type="button" onClick={() => setConfirming(true)}>Resolve</button>}
    </li>
  )
}
