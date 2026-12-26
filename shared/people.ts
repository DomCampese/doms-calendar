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

/** The people in the most plans, from A to Z, spelled as in their latest plan. */
export function usualPeople(plans: Plan[], limit: number) {
  const people = new Map<string, { name: string; plans: number }>()
  for (const plan of plans.toSorted((a, b) => b.startDate.localeCompare(a.startDate))) {
    for (const name of splitPeople(plan.people)) {
      if (samePerson(name, 'others')) continue
      const person = people.get(name.toLowerCase()) ?? { name, plans: 0 }
      person.plans++
      people.set(name.toLowerCase(), person)
    }
  }
  return [...people.values()]
    .sort((a, b) => b.plans - a.plans)
    .slice(0, limit)
    .map(({ name }) => name)
    .sort((a, b) => a.localeCompare(b))
}
