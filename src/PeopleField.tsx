import { useState } from 'preact/hooks'
import { LIMITS, type CalendarEvent } from '../shared/events'
import { everyone, joinPeople, samePerson, SEPARATOR, splitPeople } from '../shared/people'
import './PeopleField.css'

interface Props {
  people: string
  /** A name still being typed. The form adds it on submit, so it is not lost. */
  typed: string
  events: CalendarEvent[]
  onChange(people: string): void
  onType(text: string): void
}

/** Whether any word in the name starts with the text. */
const matches = (name: string, text: string) => ` ${name}`.toLowerCase().includes(` ${text.toLowerCase()}`)

const NONE = -1

export function PeopleField({ people, typed, events, onChange, onType }: Props) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(NONE)
  const picked = splitPeople(people)
  const known = everyone(events)
  const text = typed.trim()
  const includes = (names: string[], name: string) => names.some((other) => samePerson(other, name))
  const found = known.filter((name) => !includes(picked, name) && matches(name, text))
  const isNew = text !== '' && !includes([...known, ...picked], text)
  const options = isNew ? [...found, text] : found
  const showing = open && options.length > 0

  function add(names: string[]) {
    // Use the spelling already in the list.
    const spelled = names.map((name) => known.find((other) => samePerson(other, name)) ?? name)
    if (spelled.length > 0) onChange(joinPeople(splitPeople(joinPeople([...picked, ...spelled]))))
  }

  function type(value: string) {
    const names = value.split(SEPARATOR)
    onType(names.pop()!.trimStart())
    add(splitPeople(joinPeople(names)))
    setActive(value.trim() ? 0 : NONE)
    setOpen(true)
  }

  function pick(name: string) {
    add([name])
    onType('')
    setActive(NONE)
    setOpen(false)
  }

  function move(by: number) {
    const from = active === NONE && by < 0 ? 0 : active
    setActive(showing ? (from + by + options.length) % options.length : 0)
    setOpen(true)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.isComposing) return
    if (e.key === 'ArrowDown') move(1)
    else if (e.key === 'ArrowUp') move(-1)
    else if (e.key === 'Escape' && showing) setOpen(false)
    else if (e.key === 'Enter') {
      if (showing && active !== NONE) pick(options[active])
      else if (text) pick(text)
      else setOpen(false)
    } else return
    e.preventDefault()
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
      <div class="search">
        <input
          id="person"
          role="combobox"
          aria-label="Add someone"
          aria-expanded={showing}
          aria-controls="people-options"
          aria-autocomplete="list"
          aria-activedescendant={showing && active !== NONE ? `person-${active}` : undefined}
          placeholder="Add someone"
          autocomplete="off"
          autocapitalize="words"
          enterkeyhint="done"
          maxLength={LIMITS.people}
          value={typed}
          onInput={(e) => type(e.currentTarget.value)}
          onFocus={(e) => {
            // Leave room for the list above a phone's keyboard.
            e.currentTarget.scrollIntoView({ block: 'start' })
            setOpen(true)
          }}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {showing && (
          // Pressing an option must not take focus from the box, or the list closes before the click.
          <ul id="people-options" role="listbox" aria-label="People" onMouseDown={(e) => e.preventDefault()}>
            {options.map((name, i) => (
              <li
                key={name.toLowerCase()}
                id={`person-${i}`}
                role="option"
                aria-selected={i === active}
                ref={i === active ? (row) => row?.scrollIntoView({ block: 'nearest' }) : undefined}
                onPointerMove={(e) => e.pointerType === 'mouse' && setActive(i)}
                onClick={() => pick(name)}
              >
                {isNew && i === found.length ? `Add "${name}"` : name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </fieldset>
  )
}
