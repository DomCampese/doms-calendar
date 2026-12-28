const CHECK_MS = 60_000
/** How long after a tap the page is left alone. */
const IDLE_MS = 15_000
/** GitHub's servers can disagree for a while after a deploy, so do not reload in a loop. */
const RELOAD_GAP_MS = 5 * 60_000
const RELOADED_KEY = 'reloaded-at'

// The build puts a hash of the contents in these names, so a new version has new names.
const files = [...document.querySelectorAll('script[src], link[rel="stylesheet"]')].map(
  (tag) => tag.getAttribute('src') ?? tag.getAttribute('href')!,
)
let lastTap = 0

// The password box has the cursor from the start, so an empty one is not in use.
const isTyping = () => {
  const box = document.activeElement
  return (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement) && box.value !== ''
}

const isBusy = () =>
  Date.now() - lastTap < IDLE_MS || document.querySelector('dialog[open]') !== null || isTyping()

async function hasNewVersion() {
  const response = await fetch(location.pathname, { cache: 'no-store' })
  if (!response.ok) return false
  const html = await response.text()
  // A Wi-Fi sign-in page can answer instead of the site. It has no app in it.
  return html.includes('id="app"') && files.some((file) => !html.includes(file))
}

async function update() {
  if (document.visibilityState !== 'visible' || isBusy()) return
  if (Date.now() - Number(sessionStorage.getItem(RELOADED_KEY)) < RELOAD_GAP_MS) return
  const isNew = await hasNewVersion().catch(() => false)
  if (!isNew || isBusy()) return
  sessionStorage.setItem(RELOADED_KEY, String(Date.now()))
  location.reload()
}

addEventListener('pointerdown', () => { lastTap = Date.now() }, { passive: true })
document.addEventListener('visibilitychange', () => void update())
setInterval(() => void update(), CHECK_MS)
