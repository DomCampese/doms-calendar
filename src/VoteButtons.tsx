import type { RefObject } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { CalendarEvent, Vote } from '../shared/events'
import * as api from './api'
import { Confetti } from './Confetti'
import { success, tick } from './haptic'
import { track } from './track'
import './VoteButtons.css'

const LIKED_KEY = 'doms-calendar-likes'
const DISLIKED_KEY = 'doms-calendar-dislikes'

const savedPlans = (key: string) => new Set<string>(JSON.parse(localStorage.getItem(key) ?? '[]'))

function savedVote(id: string): Vote {
  if (savedPlans(LIKED_KEY).has(id)) return 1
  return savedPlans(DISLIKED_KEY).has(id) ? -1 : 0
}

function rememberVote(id: string, vote: Vote) {
  for (const [key, value] of [[LIKED_KEY, 1], [DISLIKED_KEY, -1]] as const) {
    const plans = savedPlans(key)
    if (vote === value) plans.add(id)
    else plans.delete(id)
    localStorage.setItem(key, JSON.stringify([...plans]))
  }
}

const Thumb = () => (
  <svg class="thumb" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M7 9l3-7c1.7 0 2.5 1 2.5 2.5V8H17c1 0 1.6.8 1.4 1.7l-1.3 6.5c-.2.8-.8 1.3-1.6 1.3H7zM7 9H2v8.5h5" />
  </svg>
)

const RainCloud = () => (
  <svg class="rain-cloud" viewBox="0 0 48 46" aria-hidden="true">
    <path class="drop" d="M14 32v6" />
    <path class="drop" d="M24 32v6" />
    <path class="drop" d="M34 32v6" />
    <path class="cloud" d="M12 31a8.5 8.5 0 0 1-1-17A13 13 0 0 1 35 11a10 10 0 0 1 1 20z" />
    <circle cx="18" cy="18.5" r="2" />
    <circle cx="30" cy="18.5" r="2" />
    <path class="frown" d="M20 26q4-4.5 8 0" />
  </svg>
)

interface Props {
  event: CalendarEvent
  onVoted(id: string, likes: number): void
}

export function VoteButtons({ event, onVoted }: Props) {
  /** What was just tapped, until the server answers. */
  const [sending, setSending] = useState<Vote | null>(null)
  const [error, setError] = useState('')
  /** The last vote cast here, to animate. A new count restarts the animation. */
  const [cast, setCast] = useState<{ vote: Vote; count: number }>({ vote: 0, count: 0 })
  const like = useRef<HTMLButtonElement>(null)
  const dislike = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    success(like.current)
    tick(dislike.current)
  }, [])
  const saved = savedVote(event.id)
  const vote = sending ?? saved
  const count = event.likes + vote - saved

  async function choose(tapped: Vote) {
    if (sending !== null) return
    const now = tapped === saved ? 0 : tapped
    setSending(now)
    setError('')
    setCast({ vote: now, count: cast.count + 1 })
    try {
      const { likes } = await api.vote(event.id, now)
      rememberVote(event.id, now)
      if (now) void track('action', now === 1 ? 'like' : 'dislike')
      onVoted(event.id, likes)
    } catch (problem) {
      setError((problem as Error).message)
    }
    setSending(null)
  }

  const thumb = (value: Vote, name: string, ref: RefObject<HTMLButtonElement | null>) => (
    <button
      ref={ref}
      type="button"
      class={`${name.toLowerCase()}${cast.vote === value ? ' just-cast' : ''}`}
      aria-pressed={vote === value}
      aria-label={`${name} ${event.title}`}
      onClick={() => void choose(value)}
    >
      <Thumb />
    </button>
  )

  return (
    <>
      <div class="votes" role="group" aria-label={`Votes for ${event.title}`}>
        {thumb(1, 'Like', like)}
        <b>{count !== 0 && count}</b>
        {thumb(-1, 'Dislike', dislike)}
        {cast.vote === -1 && <RainCloud key={cast.count} />}
      </div>
      {error && <p class="error" role="alert">{error}</p>}
      {cast.vote === 1 && <Confetti key={cast.count} from={like} />}
    </>
  )
}
