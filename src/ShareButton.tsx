import { useState } from 'preact/hooks'
import { tick } from './haptic'

const COPIED_MS = 2500

interface Props {
  title: string
  /** Relative to the site's root. */
  path: string
  class?: string
}

export function ShareButton({ title, path, class: className }: Props) {
  const [copied, setCopied] = useState(false)

  async function share() {
    const url = new URL(`${import.meta.env.BASE_URL}${path}`, location.href).href
    if (navigator.share) {
      // Rejects when the share sheet is closed without choosing anything.
      await navigator.share({ title, url }).catch(() => {})
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), COPIED_MS)
    } catch {
      window.prompt('Copy this link:', url)
    }
  }

  return <button ref={tick} type="button" class={className} aria-live="polite" onClick={() => void share()}>{copied ? 'Link copied' : 'Share'}</button>
}
