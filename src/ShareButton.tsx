import { useState } from 'preact/hooks'

const COPIED_MS = 2500

export function ShareButton() {
  const [copied, setCopied] = useState(false)

  async function share() {
    const url = new URL(`${import.meta.env.BASE_URL}about/`, location.href).href
    if (navigator.share) {
      // Rejects when the share sheet is closed without choosing anything.
      await navigator.share({ title: 'Make plans with Dom', url }).catch(() => {})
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

  return <button type="button" class="plain" aria-live="polite" onClick={() => void share()}>{copied ? 'Link copied' : 'Share'}</button>
}
