import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'

// Where the page switches between the list and the month, so opening a foldable phone crosses it.
const PHONE = '(max-width: 760px)'
const UNFOLD_MS = 400

interface Props {
  title: string
  onClose(): void
  children: ComponentChildren
}

export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])

  // iOS can leave a dialog too high when a foldable is opened, and showing it again places it afresh.
  // This only watches the width: the keyboard changes the height, and must not trigger it.
  useEffect(() => {
    const phone = matchMedia(PHONE)
    let timer: number | undefined
    const showAgain = () => {
      const dialog = ref.current!
      const { scrollTop } = dialog
      dialog.close()
      dialog.showModal()
      dialog.scrollTop = scrollTop
    }
    const onChange = () => {
      clearTimeout(timer)
      timer = window.setTimeout(showAgain, UNFOLD_MS)
    }
    phone.addEventListener('change', onChange)
    return () => {
      clearTimeout(timer)
      phone.removeEventListener('change', onChange)
    }
  }, [])

  // The close event arrives late, so after showAgain the dialog is already open.
  const onClosed = () => {
    if (!ref.current?.open) onClose()
  }
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onClose={onClosed}>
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
