import { useEffect, useRef, useState } from 'preact/hooks'
import type { CalendarEvent } from '../shared/events'
import * as api from './api'
import { Confetti } from './Confetti'
import { success } from './haptic'
import { track } from './track'
import './LikeButton.css'

const LIKED_KEY = 'doms-calendar-likes'

const likedPlans = () => new Set<string>(JSON.parse(localStorage.getItem(LIKED_KEY) ?? '[]'))

function rememberLike(id: string, liked: boolean) {
  const plans = likedPlans()
  if (liked) plans.add(id)
  else plans.delete(id)
  localStorage.setItem(LIKED_KEY, JSON.stringify([...plans]))
}

const Thumb = () => (
  <svg class="thumb" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M7 9l3-7c1.7 0 2.5 1 2.5 2.5V8H17c1 0 1.6.8 1.4 1.7l-1.3 6.5c-.2.8-.8 1.3-1.6 1.3H7zM7 9H2v8.5h5" />
  </svg>
)

interface Props {
  event: CalendarEvent
  onLiked(id: string, likes: number): void
}

export function LikeButton({ event, onLiked }: Props) {
  /** What was just tapped, until the server answers. */
  const [sending, setSending] = useState<boolean | null>(null)
  const [error, setError] = useState('')
  /** How many times it was liked just now. Each one restarts the confetti. */
  const [cheers, setCheers] = useState(0)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => success(button.current), [])
  const saved = likedPlans().has(event.id)
  const liked = sending ?? saved
  const count = event.likes + Number(liked) - Number(saved)

  async function toggle() {
    if (sending !== null) return
    const now = !saved
    setSending(now)
    setError('')
    if (now) setCheers(cheers + 1)
    try {
      const { likes } = await api.likeEvent(event.id, now)
      rememberLike(event.id, now)
      if (now) void track('action', 'like')
      onLiked(event.id, likes)
    } catch (problem) {
      setError((problem as Error).message)
    }
    setSending(null)
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        class={cheers > 0 ? 'like cheer' : 'like'}
        aria-pressed={liked}
        aria-label={`Like ${event.title}, ${count} so far`}
        onClick={() => void toggle()}
      >
        <Thumb />{count > 0 && <b>{count}</b>}
      </button>
      {error && <p class="error" role="alert">{error}</p>}
      {cheers > 0 && <Confetti key={cheers} from={button} />}
    </>
  )
}
