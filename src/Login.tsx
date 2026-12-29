import { useState } from 'preact/hooks'
import { logIn } from './api'
import { PosterArt, POSTERS } from './posters'
import { track } from './track'
import './Login.css'

export function Login({ month, onDone }: { month: number; onDone(): void }) {
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    const password = new FormData(e.currentTarget as HTMLFormElement).get('password')
    setChecking(true)
    setError('')
    try {
      await logIn(String(password))
      void track('action', 'sign-in')
      onDone()
    } catch (problem) {
      setError((problem as Error).message)
      setChecking(false)
    }
  }

  const { ground, text } = POSTERS[month - 1]
  return (
    <main class="login" style={{ background: ground, color: text }}>
      <form onSubmit={submit}>
        <h1>Dom's Calendar</h1>
        <label>
          Password
          <input id="password" name="password" type="password" required autocomplete="current-password" autofocus />
        </label>
        {error && <p class="error" role="alert">{error}</p>}
        <button type="submit" class="primary" disabled={checking}>{checking ? 'Checking…' : 'Open'}</button>
        <a href={`${import.meta.env.BASE_URL}about/`}>What is this calendar for?</a>
      </form>
      <PosterArt month={month} />
    </main>
  )
}
