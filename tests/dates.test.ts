import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, isDate } from '../shared/dates'
import { InvalidInput, overlaps, readEvent, type When } from '../shared/events'
import { movedEndDate, rollPastMidnight } from '../src/formDates'

const when = (startDate: string, startTime: string | null, endDate: string, endTime: string | null): When => ({
  startDate,
  startTime,
  endDate,
  endTime,
})

describe('date helpers', () => {
  it('steps through every day of the century', () => {
    let day = '2000-01-01'
    while (day < '2099-12-31') {
      const next = addDays(day, 1)
      if (!isDate(next) || daysBetween(day, next) !== 1 || addDays(next, -1) !== day) throw new Error(day)
      day = next
    }
    expect(day).toBe('2099-12-31')
  })

  it('knows which dates exist', () => {
    expect(isDate('2028-02-29')).toBe(true)
    for (const bad of ['2027-02-29', '2027-02-30', '2027-13-01', '12027-01-01', '', null]) expect(isDate(bad)).toBe(false)
  })

  it('refuses a bad date in every helper', () => {
    expect(() => addDays('', 1)).toThrow('Not a date')
    expect(() => daysBetween('', '2027-01-01')).toThrow('Not a date')
  })
})

describe('form dates', () => {
  it('keeps the length when the start moves', () => {
    expect(movedEndDate('2027-03-14', '2027-03-12', '2027-03-05')).toBe('2027-03-07')
    expect(movedEndDate('2027-03-14', '2027-03-12', '2027-03-30')).toBe('2027-04-01')
    expect(movedEndDate('', '2027-03-12', '2027-03-30')).toBe('2027-03-30')
  })

  it('ends past midnight on the next day', () => {
    expect(rollPastMidnight(when('2027-12-31', '21:00', '2027-12-31', '01:00')).endDate).toBe('2028-01-01')
    expect(rollPastMidnight(when('2027-03-05', '19:00', '2027-03-05', '19:00')).endDate).toBe('2027-03-05')
  })

  it('leaves a cleared date alone', () => {
    const cleared = when('', '19:00', '', '01:00')
    expect(rollPastMidnight(cleared)).toBe(cleared)
  })
})

describe('late nights', () => {
  const lateNight = when('2027-03-05', '21:00', '2027-03-06', '02:00')

  it('do not clash with an all-day plan the next day', () => {
    const saturday = when('2027-03-06', null, '2027-03-06', null)
    expect(overlaps(lateNight, saturday)).toBe(false)
    expect(overlaps(saturday, lateNight)).toBe(false)
    expect(overlaps(lateNight, when('2027-03-05', null, '2027-03-05', null))).toBe(true)
    expect(overlaps(when('2027-03-05', '21:00', '2027-03-06', '07:00'), saturday)).toBe(true)
  })

  it('still clash with a flight at 1am', () => {
    expect(overlaps(lateNight, when('2027-03-06', '01:00', '2027-03-06', '05:00'))).toBe(true)
  })
})

it('rejects a plan that starts and ends at the same time', () => {
  const plan = { title: 'Dinner', kind: 'out' }
  expect(() => readEvent({ ...plan, ...when('2027-03-05', '19:00', '2027-03-05', '19:00') })).toThrow(InvalidInput)
  expect(readEvent({ ...plan, ...when('2027-03-05', '19:00', '2027-03-06', '19:00') }).endDate).toBe('2027-03-06')
})
