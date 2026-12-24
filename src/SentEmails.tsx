import { useEffect, useState } from 'preact/hooks'
import type { SentEmail } from '../shared/events'
import * as api from './api'

const sentAt = (time: string) =>
  new Date(time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export function SentEmails() {
  const [emails, setEmails] = useState<SentEmail[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.loadEmails().then(setEmails, (problem: Error) => setError(problem.message))
  }, [])

  if (error) return <p class="error" role="alert">{error}</p>
  if (!emails) return <p>Loading…</p>
  return (
    <>
      <p>
        The latest 100. "Sent" means Resend took it. To see if it was delivered,{' '}
        <a href="https://resend.com/emails" target="_blank" rel="noreferrer">check Resend</a>.
      </p>
      {emails.length === 0 && <p>No emails yet.</p>}
      {emails.map((email) => (
        <article key={email.id} class="proposal">
          <h3>{email.subject}</h3>
          <p>To {email.recipient}, {sentAt(email.sentAt)}</p>
          {email.error ? <p class="error">Not sent. {email.error}</p> : <p>Sent</p>}
          <details>
            <summary>Read it</summary>
            <p class="notes">{email.text}</p>
          </details>
        </article>
      ))}
    </>
  )
}
