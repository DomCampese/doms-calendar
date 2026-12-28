import type { RefObject } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import './Confetti.css'

const PIECES = 60
const PIECES_FROM_BUTTON = 24
/** How far a button's burst reaches, in pixels. Otherwise it fills the screen. */
const BUTTON_REACH = 300
const COLORS = ['#c93620', '#ffe135', '#8cc4ee', '#f3a3b8', '#1c7348', '#7a3cae']
const SECONDS = 2.8

const between = (low: number, high: number) => low + Math.random() * (high - low)

/** Distances are shares of the burst's reach. */
const makePiece = (_: unknown, i: number) => ({
  color: COLORS[i % COLORS.length],
  sideways: between(-0.5, 0.5),
  up: between(0.08, 0.4),
  fall: between(0.18, 0.3),
  spin: between(-7, 7),
  flip: between(4, 10),
})

function burst(canvas: HTMLCanvasElement, from?: HTMLElement | null) {
  const pen = canvas.getContext('2d')!
  const pieces = Array.from({ length: from ? PIECES_FROM_BUTTON : PIECES }, makePiece)
  let start = 0
  let frame = requestAnimationFrame(function draw(now) {
    if (!start) {
      // Not sooner: a dialog has no size until it is shown.
      start = now
      canvas.width = canvas.clientWidth * devicePixelRatio
      canvas.height = canvas.clientHeight * devicePixelRatio
    }
    const { clientWidth, clientHeight } = canvas
    const box = from?.getBoundingClientRect()
    const [x, y] = box
      ? [box.x + box.width / 2, box.y + box.height / 2]
      : [clientWidth * 0.5, clientHeight * 0.45]
    const [width, height] = box ? [BUTTON_REACH, BUTTON_REACH] : [clientWidth, clientHeight]
    const seconds = (now - start) / 1000
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, canvas.width, canvas.height)
    if (seconds > SECONDS) return
    const spread = 1 - Math.exp(-4 * seconds)
    for (const { color, sideways, up, fall, spin, flip } of pieces) {
      pen.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      pen.translate(x + width * sideways * spread, y + height * (fall * seconds ** 2 - up * spread))
      pen.rotate(spin * seconds)
      pen.scale(1, Math.cos(flip * seconds))
      pen.fillStyle = color
      pen.fillRect(-4.5, -7.5, 9, 15)
    }
    frame = requestAnimationFrame(draw)
  })
  return () => cancelAnimationFrame(frame)
}

/**
 * One burst. With a dialog open it belongs inside it, because a modal covers everything outside.
 * It is a canvas because Safari left some pieces at the start when each was a CSS animation.
 */
export function Confetti({ from }: { from?: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) return burst(ref.current!, from?.current)
  }, [])
  return <canvas ref={ref} class="confetti" aria-hidden="true" />
}
