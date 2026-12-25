import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'

interface Props {
  title: string
  onClose(): void
  children: ComponentChildren
}

export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const edited = useRef(false)
  const pressedOutside = useRef(false)
  useEffect(() => ref.current?.showModal(), [])

  // Clicks on the backdrop go to the dialog itself, and so do clicks on its padding.
  const isOutside = ({ clientX: x, clientY: y }: MouseEvent) => {
    const { left, right, top, bottom } = ref.current!.getBoundingClientRect()
    return x < left || x > right || y < top || y > bottom
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onClose={onClose}
      onInput={() => {
        edited.current = true
      }}
      onPointerDown={(e) => {
        pressedOutside.current = isOutside(e)
      }}
      onClick={(e) => {
        // The press has to start outside too, or selecting text past the edge would close it.
        // People tap outside to put the keyboard away, so that never loses what they typed.
        if (e.target === ref.current && pressedOutside.current && isOutside(e) && !edited.current) ref.current?.close()
      }}
    >
      <header>
        <h2 id="dialog-title">{title}</h2>
        <button type="button" class="close" aria-label="Close" onClick={() => ref.current?.close()}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 4l12 12M16 4 4 16" />
          </svg>
        </button>
      </header>
      {children}
    </dialog>
  )
}
