import type { EventDetails, When } from './events'

/** People are stored as text, with a comma between names. Older plans also used +, & and "and". */
export const SEPARATOR = /[,+&]|\sand\s/i

type Plan = Pick<EventDetails & When, 'people' | 'startDate'>

export const samePerson = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** The names in the text, each once. */
export function splitPeople(text: string) {
  const names = text.split(SEPARATOR).map((name) => name.trim()).filter(Boolean)
  return names.filter((name, i) => names.findIndex((other) => samePerson(other, name)) === i)
}

export const joinPeople = (names: string[]) => names.join(', ')

/** Everyone in the plans, from A to Z, spelled as in their latest plan. */
export function everyone(plans: Plan[]) {
  const spelling = new Map<string, string>()
  for (const plan of plans.toSorted((a, b) => a.startDate.localeCompare(b.startDate))) {
    for (const name of splitPeople(plan.people)) spelling.set(name.toLowerCase(), name)
  }
  spelling.delete('others')
  return [...spelling.values()].sort((a, b) => a.localeCompare(b))
}
