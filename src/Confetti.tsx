import { useEffect, useRef } from 'preact/hooks'

const PIECES = 60
const COLORS = ['#c93620', '#f6b72b', '#8cc4ee', '#f3a3b8', '#1c7348', '#7a3cae']
const SECONDS = 2.8

const between = (low: number, high: number) => low + Math.random() * (high - low)

/** Distances are shares of the screen. */
const makePiece = (_: unknown, i: number) => ({
  color: COLORS[i % COLORS.length],
  sideways: between(-0.5, 0.5),
  up: between(0.08, 0.4),
  fall: between(0.18, 0.3),
  spin: between(-7, 7),
  flip: between(4, 10),
})

function burst(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext('2d')!
  const pieces = Array.from({ length: PIECES }, makePiece)
  let start = 0
  let frame = requestAnimationFrame(function draw(now) {
    if (!start) {
      // Not sooner: a dialog has no size until it is shown.
      start = now
      canvas.width = canvas.clientWidth * devicePixelRatio
      canvas.height = canvas.clientHeight * devicePixelRatio
    }
    const { clientWidth: width, clientHeight: height } = canvas
    const seconds = (now - start) / 1000
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, canvas.width, canvas.height)
    if (seconds > SECONDS) return
    const spread = 1 - Math.exp(-4 * seconds)
    for (const { color, sideways, up, fall, spin, flip } of pieces) {
      pen.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      pen.translate(width * (0.5 + sideways * spread), height * (0.45 - up * spread + fall * seconds ** 2))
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
export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) return burst(ref.current!)
  }, [])
  return <canvas ref={ref} class="confetti" aria-hidden="true" />
}
