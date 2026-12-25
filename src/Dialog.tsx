import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { lockPage } from './lockPage'

interface Props {
  title: string
  onClose(): void
  children: ComponentChildren
}

export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const unlock = lockPage()
    ref.current?.showModal()
    return unlock
  }, [])
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onClose={onClose}>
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
