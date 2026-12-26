import { useState } from 'preact/hooks'
import { LIMITS, type CalendarEvent } from '../shared/events'
import { everyone, joinPeople, samePerson, SEPARATOR, splitPeople } from '../shared/people'

const SOMEONE_NEW = '+'

const focus = (input: HTMLInputElement | null) => input?.focus()

interface Props {
  people: string
  /** A name still being typed. The form adds it on submit, so it is not lost. */
  typed: string
  events: CalendarEvent[]
  onChange(people: string): void
  onType(text: string): void
}

export function PeopleField({ people, typed, events, onChange, onType }: Props) {
  const picked = splitPeople(people)
  const known = everyone(events)
  const [addingNew, setAddingNew] = useState(known.length === 0)
  const others = known.filter((name) => !picked.some((other) => samePerson(other, name)))

  function add(text: string) {
    // Use the spelling already in the list.
    const names = splitPeople(text).map((name) => known.find((other) => samePerson(other, name)) ?? name)
    if (names.length > 0) onChange(joinPeople(splitPeople(joinPeople([...picked, ...names]))))
  }

  function choose(select: HTMLSelectElement) {
    if (select.value === SOMEONE_NEW) setAddingNew(true)
    else add(select.value)
    select.value = ''
  }

  function type(text: string) {
    const names = text.split(SEPARATOR)
    onType(names.pop()!.trimStart())
    add(joinPeople(names))
  }

  function finish() {
    add(typed)
    onType('')
    setAddingNew(known.length === 0)
  }

  return (
    <fieldset class="people">
      <legend>With</legend>
      {picked.map((name) => (
        <button key={name.toLowerCase()} type="button" class="picked" aria-label={`Remove ${name}`} onClick={() => onChange(joinPeople(picked.filter((other) => other !== name)))}>
          {name}
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17" /></svg>
        </button>
      ))}
      {addingNew ? (
        <div class="add-person">
          <input
            id="person"
            aria-label="Name"
            placeholder="Name"
            ref={known.length > 0 ? focus : undefined}
            autocomplete="off"
            autocapitalize="words"
            enterkeyhint="done"
            maxLength={LIMITS.people}
            value={typed}
            onInput={(e) => type(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.isComposing || !typed.trim()) return
              e.preventDefault()
              finish()
            }}
          />
          <button type="button" onClick={finish}>{typed.trim() || known.length === 0 ? 'Add' : 'Cancel'}</button>
        </div>
      ) : (
        <select id="people" aria-label="Add someone" onChange={(e) => choose(e.currentTarget)}>
          <option value="">Add someone</option>
          {others.map((name) => <option key={name.toLowerCase()} value={name}>{name}</option>)}
          <option value={SOMEONE_NEW}>Someone new…</option>
        </select>
      )}
    </fieldset>
  )
}
