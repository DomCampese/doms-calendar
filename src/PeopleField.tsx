import { useState } from 'preact/hooks'
import { LIMITS, type CalendarEvent } from '../shared/events'
import { joinPeople, samePerson, SEPARATOR, splitPeople, usualPeople } from '../shared/people'

const SUGGESTIONS = 8

interface Props {
  people: string
  /** A name still being typed. The form adds it on submit, so it is not lost. */
  typed: string
  events: CalendarEvent[]
  onChange(people: string): void
  onType(text: string): void
}

const unique = (names: string[]) => splitPeople(joinPeople(names))

export function PeopleField({ people, typed, events, onChange, onType }: Props) {
  const picked = splitPeople(people)
  // Chips keep their place when picked or not, so none jumps from under a finger.
  const [usual] = useState(() => usualPeople(events, SUGGESTIONS))
  const [added, setAdded] = useState(picked)
  const shown = unique([...usual, ...added])
  const isPicked = (name: string) => picked.some((other) => samePerson(other, name))

  function add(text: string) {
    // Use the spelling already on a chip.
    const names = splitPeople(text).map((name) => shown.find((other) => samePerson(other, name)) ?? name)
    if (names.length === 0) return
    setAdded(unique([...added, ...names]))
    onChange(joinPeople(unique([...picked, ...names])))
  }

  function type(text: string) {
    const names = text.split(SEPARATOR)
    onType(names.pop()!.trimStart())
    add(joinPeople(names))
  }

  function toggle(name: string) {
    if (isPicked(name)) return onChange(joinPeople(picked.filter((other) => !samePerson(other, name))))
    onChange(joinPeople([...picked, name]))
    // "Jo" was the start of this name, not another person.
    if (name.toLowerCase().startsWith(typed.trim().toLowerCase())) onType('')
  }

  function finish() {
    add(typed)
    onType('')
  }

  return (
    <fieldset class="people">
      <legend>With</legend>
      {shown.map((name) => (
        <label key={name.toLowerCase()} class="chip">
          <input type="checkbox" checked={isPicked(name)} onChange={() => toggle(name)} />
          <span>{name}</span>
        </label>
      ))}
      <div class="add-person">
        <input
          id="person"
          aria-label="Add someone"
          placeholder="Add someone"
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
        <button type="button" onClick={finish}>Add</button>
      </div>
    </fieldset>
  )
}
