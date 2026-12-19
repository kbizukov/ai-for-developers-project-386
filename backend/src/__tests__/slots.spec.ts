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

  it('keeps slots inside working hours for a longer meeting type', () => {
    const slots = computeSlots(240, new Date('2026-12-19T00:00:00.000Z'))

    expect(slots[0].start).toBe('2026-12-19T07:00:00.000Z')
    expect(slots.at(-1)?.start).toBe('2027-01-01T11:00:00.000Z')
    expect(slots.at(-1)?.end).toBe('2027-01-01T15:00:00.000Z')
  })
})
