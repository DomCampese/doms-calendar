import { expect, it } from 'vitest'
import { splitPeople, usualPeople } from '../shared/people'

it('splits names, each once', () => {
  expect(splitPeople('Mom & Dad')).toEqual(['Mom', 'Dad'])
  expect(splitPeople(' Joe + Auna, joe,, Anne-Marie and Andy ')).toEqual(['Joe', 'Auna', 'Anne-Marie', 'Andy'])
  expect(splitPeople('')).toEqual([])
})

it('lists the most frequent people from A to Z, spelled as in their latest plan', () => {
  const plans = [
    { people: 'joe, Sam', startDate: '2026-01-01' },
    { people: 'Joe + Auna + others', startDate: '2026-03-01' },
    { people: '', startDate: '2026-04-01' },
  ]
  expect(usualPeople(plans, 8)).toEqual(['Auna', 'Joe', 'Sam'])
  expect(usualPeople(plans, 1)).toEqual(['Joe'])
})
