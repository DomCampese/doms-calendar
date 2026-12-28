import './Lock.css'

/** Pass a label where no text beside the lock says what it means. */
export const Lock = ({ label }: { label?: string }) => (
  <svg class="lock" viewBox="0 0 16 16" role="img" aria-label={label} aria-hidden={!label}>
    <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="2" />
    <path d="M2.5 7h11v8h-11z" fill="currentColor" />
  </svg>
)
