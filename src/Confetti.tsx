import { useState } from 'preact/hooks'

const PIECES = 48
const COLORS = ['#c93620', '#f6b72b', '#8cc4ee', '#f3a3b8', '#1c7348', '#7a3cae']

const between = (low: number, high: number) => low + Math.random() * (high - low)

const makePiece = (i: number) => ({
  '--x': `${between(-48, 48)}vw`,
  '--up': `${between(-38, -8)}vh`,
  '--turn': `${between(-900, 900)}deg`,
  background: COLORS[i % COLORS.length],
  animationDuration: `${between(1.6, 2.8)}s`,
})

/** One burst. With a dialog open it belongs inside it, because a modal covers everything outside. */
export function Confetti() {
  const [pieces] = useState(() => Array.from({ length: PIECES }, (_, i) => makePiece(i)))
  return <div class="confetti" aria-hidden="true">{pieces.map((style, i) => <i key={i} style={style} />)}</div>
}
