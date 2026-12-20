import { describe, expect, it } from 'vitest'
import { computeSlots } from '../slots.ts'

describe('computeSlots', () => {
  it('builds 30-minute starts from 10:00 to the last start that fits 18:00 Moscow time over 14 days', () => {
    const slots = computeSlots(45, new Date('2026-12-19T00:00:00.000Z'))

    expect(slots).toHaveLength(14 * 15)
    expect(slots[0]).toEqual({
      start: '2026-12-19T07:00:00.000Z',
      end: '2026-12-19T07:45:00.000Z',
    })
    expect(slots[14]).toEqual({
      start: '2026-12-19T14:00:00.000Z',
      end: '2026-12-19T14:45:00.000Z',
    })
    expect(slots.at(-1)).toEqual({
      start: '2027-01-01T14:00:00.000Z',
      end: '2027-01-01T14:45:00.000Z',
    })
  })

  it('skips starts that have already begun', () => {
    const slots = computeSlots(45, new Date('2026-12-19T08:15:00.000Z'))

    expect(slots[0].start).toBe('2026-12-19T08:30:00.000Z')
  })

  it('skips a start equal to the current time', () => {
    const slots = computeSlots(45, new Date('2026-12-19T07:00:00.000Z'))

    expect(slots[0].start).toBe('2026-12-19T07:30:00.000Z')
  })

  it('ends the last 45-minute slot before 18:00 Moscow time and offers no start that would end after it', () => {
    const slots = computeSlots(45, new Date('2026-12-19T00:00:00.000Z'))
    const day = slots.filter((slot) => slot.start.startsWith('2026-12-19'))

    expect(day.at(-1)).toEqual({
      start: '2026-12-19T14:00:00.000Z',
      end: '2026-12-19T14:45:00.000Z',
    })
    expect(day.map((slot) => slot.start)).not.toContain('2026-12-19T14:30:00.000Z')
  })

  it('ends the last 240-minute slot exactly at 18:00 Moscow time', () => {
    const slots = computeSlots(240, new Date('2026-12-19T00:00:00.000Z'))
    const day = slots.filter((slot) => slot.start.startsWith('2026-12-19'))

    expect(day.at(-1)).toEqual({
      start: '2026-12-19T11:00:00.000Z',
      end: '2026-12-19T15:00:00.000Z',
    })
  })

  it('does not offer today once working hours have ended in Moscow time', () => {
    const slots = computeSlots(45, new Date('2026-12-19T15:00:00.000Z'))

    expect(slots[0].start).toBe('2026-12-20T07:00:00.000Z')
    expect(slots.at(-1)?.start).toBe('2027-01-01T14:00:00.000Z')
  })

  it('starts the window from the Moscow date, not the UTC date', () => {
    const slots = computeSlots(45, new Date('2026-12-18T22:00:00.000Z'))

    expect(slots[0].start).toBe('2026-12-19T07:00:00.000Z')
  })

  it('keeps slots inside working hours for a longer meeting type', () => {
    const slots = computeSlots(240, new Date('2026-12-19T00:00:00.000Z'))

    expect(slots[0].start).toBe('2026-12-19T07:00:00.000Z')
    expect(slots.at(-1)?.start).toBe('2027-01-01T11:00:00.000Z')
    expect(slots.at(-1)?.end).toBe('2027-01-01T15:00:00.000Z')
  })
})
