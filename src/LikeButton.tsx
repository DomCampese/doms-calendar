import { useRef, useState } from 'preact/hooks'
import type { CalendarEvent } from '../shared/events'
import * as api from './api'
import { Confetti } from './Confetti'

const LIKED_KEY = 'doms-calendar-likes'

const likedPlans = () => new Set<string>(JSON.parse(localStorage.getItem(LIKED_KEY) ?? '[]'))

function rememberLike(id: string, liked: boolean) {
  const plans = likedPlans()
  if (liked) plans.add(id)
  else plans.delete(id)
  localStorage.setItem(LIKED_KEY, JSON.stringify([...plans]))
}

export const Thumb = () => (
  <svg class="thumb" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M7 9l3-7c1.7 0 2.5 1 2.5 2.5V8H17c1 0 1.6.8 1.4 1.7l-1.3 6.5c-.2.8-.8 1.3-1.6 1.3H7zM7 9H2v8.5h5" />
  </svg>
)

export function LikeButton({ event, onLiked }: { event: CalendarEvent; onLiked(): void }) {
  const [liked, setLiked] = useState(() => likedPlans().has(event.id))
  const [count, setCount] = useState(event.likes)
  const [error, setError] = useState('')
  /** How many times it was liked just now. Each one restarts the confetti. */
  const [cheers, setCheers] = useState(0)
  const button = useRef<HTMLButtonElement>(null)
  const sending = useRef(false)

  async function toggle() {
    if (sending.current) return
    sending.current = true
    const now = !liked
    setLiked(now)
    setCount(count + (now ? 1 : -1))
    setError('')
    if (now) setCheers(cheers + 1)
    try {
      const { likes } = await api.likeEvent(event.id, now)
      rememberLike(event.id, now)
      setCount(likes)
      onLiked()
    } catch (problem) {
      setLiked(!now)
      setCount(count)
      setError((problem as Error).message)
    }
    sending.current = false
  }

  return (
    <>
      <button ref={button} type="button" class={cheers > 0 ? 'like cheer' : 'like'} aria-pressed={liked} onClick={() => void toggle()}>
        <Thumb /> Like{count > 0 && <b>{count}</b>}
      </button>
      {error && <p class="error" role="alert">{error}</p>}
      {cheers > 0 && <Confetti key={cheers} from={button} />}
    </>
  )
}
