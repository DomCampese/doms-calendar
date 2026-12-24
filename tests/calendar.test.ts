import { describe, expect, it } from 'vitest'
import { describeWhen, overlaps, readEvent, type When } from '../shared/events'
import { layOutWeek, shiftMonth, weeksOf } from '../shared/month'

const when = (startDate: string, endDate = startDate, startTime: string | null = null, endTime: string | null = null): When => ({
  startDate,
  endDate,
  startTime,
  endTime,
})

describe('overlaps', () => {
  it.each([
    ['same evening', when('2027-01-02', '2027-01-02', '18:00', '20:00'), when('2027-01-02', '2027-01-02', '19:00', '21:00'), true],
    ['back to back', when('2027-01-02', '2027-01-02', '18:00', '20:00'), when('2027-01-02', '2027-01-02', '20:00', '21:00'), false],
    ['last day of a trip', when('2027-01-01', '2027-01-05'), when('2027-01-05', '2027-01-05', '22:00', '23:00'), true],
    ['day after a trip', when('2027-01-01', '2027-01-05'), when('2027-01-06'), false],
    ['past midnight', when('2027-01-02', '2027-01-03', '21:00', '02:00'), when('2027-01-03', '2027-01-03', '01:00', '03:00'), true],
  ])('%s', (_, a, b, expected) => {
    expect(overlaps(a, b)).toBe(expected)
    expect(overlaps(b, a)).toBe(expected)
  })
})

describe('month grid', () => {
  it('covers the month in whole weeks', () => {
    const weeks = weeksOf({ year: 2026, month: 12 })
    expect(weeks).toHaveLength(5)
    expect(weeks[0][0]).toBe('2026-11-29')
    expect(weeks[4][6]).toBe('2027-01-02')
  })

  it('crosses years', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 })
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 })
  })

  it('stacks overlapping bars and reuses free lanes', () => {
    const week = weeksOf({ year: 2027, month: 1 })[1]
    const bars = layOutWeek(
      [when('2027-01-08'), when('2026-12-30', '2027-01-05'), when('2027-01-04', '2027-01-20')],
      week,
    )
    expect(bars.map(({ lane, column, span, startsHere, endsHere }) => ({ lane, column, span, startsHere, endsHere }))).toEqual([
      { lane: 0, column: 0, span: 3, startsHere: false, endsHere: true },
      { lane: 1, column: 1, span: 6, startsHere: true, endsHere: false },
      { lane: 0, column: 5, span: 1, startsHere: true, endsHere: true },
    ])
  })

  it('draws a late night on the evening it started', () => {
    const week = weeksOf({ year: 2027, month: 1 })[1]
    const night = when('2027-01-08', '2027-01-09', '21:00', '02:00')
    expect(layOutWeek([night], week)[0]).toMatchObject({ column: 5, span: 1, endsHere: true })
    expect(describeWhen(night)).toBe('Fri, Jan 8, 9pm to 2am')
  })
})

describe('readEvent', () => {
  const good = { title: ' Ski  trip ', kind: 'trip', startDate: '2027-01-08', endDate: '2027-01-10' }

  it('tidies text and fills defaults', () => {
    expect(readEvent(good)).toMatchObject({ title: 'Ski trip', people: '', startTime: null, busy: false })
  })

  it.each([
    ['no title', { title: ' ' }],
    ['a date that does not exist', { startDate: '2027-02-30', endDate: '2027-03-01' }],
    ['ending before it starts', { endDate: '2027-01-07' }],
    ['ending at an earlier time', { endDate: '2027-01-08', startTime: '20:00', endTime: '19:00' }],
    ['only a start time', { startTime: '20:00' }],
    ['a type friends must not set', { kind: 'busy' }],
    ['a long title', { title: 'x'.repeat(121) }],
  ])('refuses %s', (_, change) => {
    expect(() => readEvent({ ...good, ...change })).toThrow()
  })
})
