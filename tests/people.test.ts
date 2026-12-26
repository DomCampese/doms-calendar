import { expect, it } from 'vitest'
import { everyone, splitPeople } from '../shared/people'

it('splits names, each once', () => {
  expect(splitPeople('Mom & Dad')).toEqual(['Mom', 'Dad'])
  expect(splitPeople(' Joe + Auna, joe,, Anne-Marie and Andy ')).toEqual(['Joe', 'Auna', 'Anne-Marie', 'Andy'])
  expect(splitPeople('')).toEqual([])
})

it('lists the most frequent people first, then A to Z, spelled as in their latest plan', () => {
  const plans = [
    { people: 'Joe and Auna + others', startDate: '2026-03-01' },
    { people: 'joe, Sam', startDate: '2026-01-01' },
    { people: '', startDate: '2026-04-01' },
  ]
  expect(everyone(plans)).toEqual(['Joe', 'Auna', 'Sam'])
})
