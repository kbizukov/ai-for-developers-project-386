import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { app, resetStore } from '../app.ts'

beforeEach(() => {
  resetStore()
})

const validMeetingType = {
  title: 'Консультация',
  description: 'Короткий разговор о задаче',
  durationMinutes: 45,
}

interface OwnerBooking {
  meetingType: { id: string; title: string; durationMinutes: number }
  start: string
  end: string
  guestName: string
  guestEmail: string
}

function createMeetingType(body: unknown) {
  return app.request('/api/meeting-types', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function createBooking(body: unknown) {
  return app.request('/api/bookings', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('api', () => {
  it('answers the health check', async () => {
    const response = await app.request('/api/health')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok' })
  })

  it('does not serve the frontend shell for unknown API paths', async () => {
    const response = await app.request('/api/unknown')

    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).not.toContain('text/html')
  })

  it('does not serve the frontend shell for the bare API prefix', async () => {
    const response = await app.request('/api')

    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).not.toContain('text/html')
  })

  it('does not serve the frontend shell for missing assets', async () => {
    const response = await app.request('/assets/missing.js')

    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).not.toContain('text/html')
  })

  it('starts with no meeting types', async () => {
    const response = await app.request('/api/meeting-types')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([])
  })

  it('creates a meeting type and lists it', async () => {
    const created = await createMeetingType(validMeetingType)
    const meetingType = (await created.json()) as {
      id: string
      title: string
      description: string
      durationMinutes: number
      createdAt: string
    }

    expect(created.status).toBe(201)
    expect(meetingType).toMatchObject(validMeetingType)
    expect(meetingType.id).toMatch(/^[0-9a-f-]{36}$/)

    const listed = (await (await app.request('/api/meeting-types')).json()) as { id: string }[]
    expect(listed.map((item) => item.id)).toContain(meetingType.id)
  })

  it('counts title length after trimming surrounding spaces', async () => {
    const response = await createMeetingType({
      ...validMeetingType,
      title: `  ${'а'.repeat(100)}  `,
    })

    expect(response.status).toBe(201)
    expect(((await response.json()) as { title: string }).title).toBe('а'.repeat(100))
  })

  it('accepts an empty description', async () => {
    const response = await createMeetingType({ ...validMeetingType, description: '' })

    expect(response.status).toBe(201)
  })

  it.each([
    ['empty title', { ...validMeetingType, title: '' }],
    ['whitespace-only title', { ...validMeetingType, title: '   ' }],
    ['title longer than 100 characters', { ...validMeetingType, title: 'а'.repeat(101) }],
    [
      'title longer than 100 characters after trimming',
      { ...validMeetingType, title: ` ${'а'.repeat(101)} ` },
    ],
    [
      'description longer than 500 characters',
      { ...validMeetingType, description: 'а'.repeat(501) },
    ],
    ['duration below 15', { ...validMeetingType, durationMinutes: 10 }],
    ['duration above 240', { ...validMeetingType, durationMinutes: 255 }],
    ['duration not a multiple of 15', { ...validMeetingType, durationMinutes: 50 }],
    ['fractional duration', { ...validMeetingType, durationMinutes: 45.5 }],
    ['missing title', { description: '', durationMinutes: 45 }],
    ['string duration', { ...validMeetingType, durationMinutes: '45' }],
  ])('answers 400 invalid_request for %s', async (_name, body) => {
    const response = await createMeetingType(body)

    expect(response.status).toBe(400)
    const json = (await response.json()) as { error: { code: string; message: string } }
    expect(json.error.code).toBe('invalid_request')
    expect(json.error.message).not.toBe('')
  })

  it('answers 400 for a body that is not JSON', async () => {
    const response = await app.request('/api/meeting-types', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    })

    expect(response.status).toBe(400)
    expect((await response.json()) as { error: { code: string } }).toMatchObject({
      error: { code: 'invalid_request' },
    })
  })

  it('returns free slots for a created meeting type', async () => {
    const created = (await (await createMeetingType(validMeetingType)).json()) as { id: string }
    const response = await app.request(`/api/meeting-types/${created.id}/slots`)
    const slots = (await response.json()) as { start: string; end: string }[]

    expect(response.status).toBe(200)
    expect(slots.length).toBeGreaterThan(0)
    expect(Object.keys(slots[0]).sort()).toEqual(['end', 'start'])
  })

  it('answers 404 for an unknown meeting type', async () => {
    const response = await app.request(
      '/api/meeting-types/6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01/slots',
    )

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: { code: 'not_found', message: 'Тип встречи не найден' },
    })
  })

  it('answers 400 invalid_request for an id that is not a UUID', async () => {
    const response = await app.request('/api/meeting-types/unknown/slots')

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: { code: 'invalid_request', message: 'Некорректный идентификатор типа встречи' },
    })
  })

  describe('slots over HTTP', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    async function createdMeetingTypeId(durationMinutes: number) {
      const created = await createMeetingType({ ...validMeetingType, durationMinutes })
      return ((await created.json()) as { id: string }).id
    }

    it('starts the 14-day window today in Moscow time at 10:00, step 30 minutes', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
      const id = await createdMeetingTypeId(45)

      const response = await app.request(`/api/meeting-types/${id}/slots`)
      const slots = (await response.json()) as { start: string; end: string }[]

      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toContain('application/json')
      expect(slots).toHaveLength(14 * 15)
      expect(slots[0]).toEqual({
        start: '2026-12-19T07:00:00.000Z',
        end: '2026-12-19T07:45:00.000Z',
      })
      expect(slots.at(-1)?.start).toBe('2027-01-01T14:00:00.000Z')
    })

    it('excludes starts that have already begun', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T08:15:00.000Z'))
      const id = await createdMeetingTypeId(45)

      const slots = (await (await app.request(`/api/meeting-types/${id}/slots`)).json()) as {
        start: string
      }[]

      expect(slots[0].start).toBe('2026-12-19T08:30:00.000Z')
    })

    it('makes each slot as long as its meeting type', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
      const id = await createdMeetingTypeId(90)

      const slots = (await (await app.request(`/api/meeting-types/${id}/slots`)).json()) as {
        start: string
        end: string
      }[]

      expect(slots[0]).toEqual({
        start: '2026-12-19T07:00:00.000Z',
        end: '2026-12-19T08:30:00.000Z',
      })
      expect(slots.at(-1)?.end).toBe('2027-01-01T15:00:00.000Z')
    })
  })

  describe('booking window over HTTP', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('answers 14 consecutive dates starting today in Moscow time', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))

      const response = await app.request('/api/booking-window')
      const body = (await response.json()) as { days: string[] }

      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toContain('application/json')
      expect(body.days).toHaveLength(14)
      expect(body.days[0]).toBe('2026-12-19')
      expect(body.days.at(-1)).toBe('2027-01-01')
      body.days.slice(1).forEach((day, index) => {
        expect(Date.parse(day) - Date.parse(body.days[index])).toBe(24 * 60 * 60 * 1000)
      })
    })

    it('starts from the Moscow date, not the UTC date', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-18T22:00:00.000Z'))

      const body = (await (await app.request('/api/booking-window')).json()) as { days: string[] }

      expect(body.days[0]).toBe('2026-12-19')
    })

    it('moves to the next Moscow date exactly at Moscow midnight', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-18T20:59:59.999Z'))
      const before = (await (await app.request('/api/booking-window')).json()) as { days: string[] }

      vi.setSystemTime(new Date('2026-12-18T21:00:00.000Z'))
      const after = (await (await app.request('/api/booking-window')).json()) as { days: string[] }

      expect(before.days[0]).toBe('2026-12-18')
      expect(after.days[0]).toBe('2026-12-19')
    })

    it('keeps the window in step with the free slots of a meeting type', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
      const created = await createMeetingType(validMeetingType)
      const id = ((await created.json()) as { id: string }).id

      const { days } = (await (await app.request('/api/booking-window')).json()) as {
        days: string[]
      }
      const slots = (await (await app.request(`/api/meeting-types/${id}/slots`)).json()) as {
        start: string
      }[]
      const slotDays = [...new Set(slots.map((slot) => slot.start.slice(0, 10)))]

      expect(slotDays.every((day) => days.includes(day))).toBe(true)
    })
  })

  describe('bookings over HTTP', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    async function createdMeetingTypeId(durationMinutes = 45) {
      const created = await createMeetingType({ ...validMeetingType, durationMinutes })
      return ((await created.json()) as { id: string }).id
    }

    const validGuest = { guestName: 'Иван Петров', guestEmail: 'ivan@example.com' }

    it('creates a booking for a free slot and answers 201 with its interval', async () => {
      const meetingTypeId = await createdMeetingTypeId(45)

      const response = await createBooking({
        meetingTypeId,
        start: '2026-12-19T07:00:00.000Z',
        ...validGuest,
      })
      const booking = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(201)
      expect(booking).toMatchObject({
        meetingTypeId,
        start: '2026-12-19T07:00:00.000Z',
        end: '2026-12-19T07:45:00.000Z',
        ...validGuest,
      })
      expect(booking.id).toMatch(/^[0-9a-f-]{36}$/)
    })

    it('removes the booked slot from the free slots of its meeting type', async () => {
      const meetingTypeId = await createdMeetingTypeId(45)

      await createBooking({ meetingTypeId, start: '2026-12-19T07:00:00.000Z', ...validGuest })
      const slots = (await (
        await app.request(`/api/meeting-types/${meetingTypeId}/slots`)
      ).json()) as {
        start: string
      }[]

      expect(slots.map((slot) => slot.start)).not.toContain('2026-12-19T07:00:00.000Z')
      expect(slots.map((slot) => slot.start)).not.toContain('2026-12-19T07:30:00.000Z')
      expect(slots[0].start).toBe('2026-12-19T08:00:00.000Z')
      expect(slots).toHaveLength(14 * 15 - 2)
    })

    it('answers 409 conflict when the slot is already booked', async () => {
      const meetingTypeId = await createdMeetingTypeId(45)
      const body = { meetingTypeId, start: '2026-12-19T07:00:00.000Z', ...validGuest }

      await createBooking(body)
      const response = await createBooking(body)

      expect(response.status).toBe(409)
      expect((await response.json()) as { error: { code: string } }).toMatchObject({
        error: { code: 'conflict' },
      })
    })

    it('answers 409 conflict for a start that is not a free slot', async () => {
      const meetingTypeId = await createdMeetingTypeId(45)

      const response = await createBooking({
        meetingTypeId,
        start: '2026-12-19T07:10:00.000Z',
        ...validGuest,
      })

      expect(response.status).toBe(409)
    })

    it('answers 409 when a booking partially overlaps an existing one of another meeting type', async () => {
      const shortId = await createdMeetingTypeId(45)
      const longId = await createdMeetingTypeId(60)

      const first = await createBooking({
        meetingTypeId: shortId,
        start: '2026-12-22T07:00:00.000Z',
        ...validGuest,
      })
      const overlapping = await createBooking({
        meetingTypeId: longId,
        start: '2026-12-22T07:30:00.000Z',
        ...validGuest,
      })

      expect(first.status).toBe(201)
      expect(overlapping.status).toBe(409)
      expect((await overlapping.json()) as { error: { code: string } }).toMatchObject({
        error: { code: 'conflict' },
      })
    })

    it('treats intervals as half-open: a start at the end of a booking is allowed', async () => {
      const longId = await createdMeetingTypeId(60)
      const shortId = await createdMeetingTypeId(30)

      const first = await createBooking({
        meetingTypeId: longId,
        start: '2026-12-22T08:00:00.000Z',
        ...validGuest,
      })
      const blocked = await createBooking({
        meetingTypeId: shortId,
        start: '2026-12-22T08:30:00.000Z',
        ...validGuest,
      })
      const backToBack = await createBooking({
        meetingTypeId: shortId,
        start: '2026-12-22T09:00:00.000Z',
        ...validGuest,
      })

      expect(first.status).toBe(201)
      expect(blocked.status).toBe(409)
      expect(backToBack.status).toBe(201)
    })

    it('answers exactly one 201 and one 409 for two parallel requests on the same slot', async () => {
      const meetingTypeId = await createdMeetingTypeId(45)
      const body = { meetingTypeId, start: '2026-12-22T10:00:00.000Z', ...validGuest }

      const statuses = (await Promise.all([createBooking(body), createBooking(body)]))
        .map((response) => response.status)
        .sort()

      expect(statuses).toEqual([201, 409])
    })

    it('answers exactly one 201 and one 409 for parallel requests on overlapping slots of different types', async () => {
      const shortId = await createdMeetingTypeId(45)
      const longId = await createdMeetingTypeId(60)

      const statuses = (
        await Promise.all([
          createBooking({
            meetingTypeId: shortId,
            start: '2026-12-22T11:00:00.000Z',
            ...validGuest,
          }),
          createBooking({
            meetingTypeId: longId,
            start: '2026-12-22T11:30:00.000Z',
            ...validGuest,
          }),
        ])
      )
        .map((response) => response.status)
        .sort()

      expect(statuses).toEqual([201, 409])
    })

    it('answers 404 not_found for an unknown meeting type', async () => {
      const response = await createBooking({
        meetingTypeId: '6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01',
        start: '2026-12-19T07:00:00.000Z',
        ...validGuest,
      })

      expect(response.status).toBe(404)
      expect(await response.json()).toEqual({
        error: { code: 'not_found', message: 'Тип встречи не найден' },
      })
    })

    it.each([
      ['empty guest name', { guestName: '' }],
      ['whitespace-only guest name', { guestName: '   ' }],
      ['guest name longer than 100 characters', { guestName: 'а'.repeat(101) }],
      ['invalid guest email', { guestEmail: 'ivan.example.com' }],
      ['missing guest email', { guestEmail: undefined }],
      ['meetingTypeId that is not a UUID', { meetingTypeId: 'unknown' }],
      ['start that is not a timestamp', { start: 'завтра' }],
      ['start without UTC designator', { start: '2026-12-19T10:00:00' }],
      ['start with a non-UTC offset', { start: '2026-12-19T10:00:00+03:00' }],
      ['start that is not a real date', { start: '2026-02-30T07:00:00.000Z' }],
    ])('answers 400 invalid_request for %s', async (_name, override) => {
      const meetingTypeId = await createdMeetingTypeId(45)

      const response = await createBooking({
        meetingTypeId,
        start: '2026-12-19T07:00:00.000Z',
        ...validGuest,
        ...override,
      })

      expect(response.status).toBe(400)
      expect((await response.json()) as { error: { code: string } }).toMatchObject({
        error: { code: 'invalid_request' },
      })
    })

    it('checks the body before the slot: malformed start in the past is 400, not 409', async () => {
      const meetingTypeId = await createdMeetingTypeId(45)

      const response = await createBooking({
        meetingTypeId,
        start: '2026-12-18T07:00:00',
        ...validGuest,
      })

      expect(response.status).toBe(400)
      expect((await response.json()) as { error: { code: string } }).toMatchObject({
        error: { code: 'invalid_request' },
      })
    })

    it('checks the body before the meeting type: malformed body with unknown type is 400', async () => {
      const response = await createBooking({
        meetingTypeId: '6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01',
        start: '2026-12-19T07:00:00.000Z',
        guestName: '',
        guestEmail: 'ivan.example.com',
      })

      expect(response.status).toBe(400)
      expect((await response.json()) as { error: { code: string } }).toMatchObject({
        error: { code: 'invalid_request' },
      })
    })

    it('checks the meeting type before the slot: unknown type with an unbookable start is 404', async () => {
      const response = await createBooking({
        meetingTypeId: '6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01',
        start: '2026-12-19T06:00:00.000Z',
        ...validGuest,
      })

      expect(response.status).toBe(404)
      expect((await response.json()) as { error: { code: string } }).toMatchObject({
        error: { code: 'not_found' },
      })
    })

    it.each([
      ['a start earlier than now', '2026-12-18T07:00:00.000Z', '2026-12-19T00:00:00.000Z'],
      ['a start equal to now', '2026-12-19T07:00:00.000Z', '2026-12-19T07:00:00.000Z'],
      ['a start after the window ends', '2027-01-02T07:00:00.000Z', '2026-12-19T00:00:00.000Z'],
      ['a start before the window begins', '2026-12-18T07:00:00.000Z', '2026-12-19T00:00:00.000Z'],
      ['a start before working hours', '2026-12-19T06:00:00.000Z', '2026-12-19T00:00:00.000Z'],
      ['a start at 18:00 Moscow time', '2026-12-19T15:00:00.000Z', '2026-12-19T00:00:00.000Z'],
      ['a start off the 30-minute step', '2026-12-19T07:15:00.000Z', '2026-12-19T00:00:00.000Z'],
      ['a start with seconds', '2026-12-19T07:00:30.000Z', '2026-12-19T00:00:00.000Z'],
      [
        'a slot that ends after 18:00 Moscow time',
        '2026-12-19T14:30:00.000Z',
        '2026-12-19T00:00:00.000Z',
      ],
    ])('answers 409 conflict for %s', async (_name, start, now) => {
      vi.setSystemTime(new Date(now))
      const meetingTypeId = await createdMeetingTypeId(45)

      const response = await createBooking({ meetingTypeId, start, ...validGuest })

      expect(response.status).toBe(409)
      expect(await response.json()).toEqual({
        error: { code: 'conflict', message: 'Слот уже занят или недоступен для записи' },
      })
    })

    it('accepts the last start that ends exactly at 18:00 Moscow time', async () => {
      const meetingTypeId = await createdMeetingTypeId(60)

      const response = await createBooking({
        meetingTypeId,
        start: '2026-12-19T14:00:00.000Z',
        ...validGuest,
      })

      expect(response.status).toBe(201)
    })
  })

  describe('owner bookings over HTTP', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    async function createdMeetingTypeId(durationMinutes: number) {
      const created = await createMeetingType({ ...validMeetingType, durationMinutes })
      return ((await created.json()) as { id: string }).id
    }

    async function ownerBookings() {
      const response = await app.request('/api/owner/bookings')
      return { status: response.status, body: (await response.json()) as OwnerBooking[] }
    }

    const guest = { guestName: 'Иван Петров', guestEmail: 'ivan@example.com' }

    it('keeps a booking that has started but not ended and drops it once it has ended', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
      const meetingTypeId = await createdMeetingTypeId(45)
      const created = await createBooking({
        meetingTypeId,
        start: '2026-12-23T07:00:00.000Z',
        ...guest,
      })
      expect(created.status).toBe(201)

      vi.setSystemTime(new Date('2026-12-23T07:20:00.000Z'))
      const during = await ownerBookings()

      vi.setSystemTime(new Date('2026-12-23T07:45:00.000Z'))
      const ended = await ownerBookings()

      expect(during.status).toBe(200)
      expect(during.body.map((item) => item.start)).toContain('2026-12-23T07:00:00.000Z')
      expect(ended.body.map((item) => item.start)).not.toContain('2026-12-23T07:00:00.000Z')
    })

    it('lists bookings of all meeting types ordered by start ascending', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
      const shortId = await createdMeetingTypeId(45)
      const longId = await createdMeetingTypeId(60)
      await createBooking({ meetingTypeId: shortId, start: '2026-12-26T07:00:00.000Z', ...guest })
      await createBooking({ meetingTypeId: longId, start: '2026-12-25T09:00:00.000Z', ...guest })
      await createBooking({ meetingTypeId: shortId, start: '2026-12-26T08:00:00.000Z', ...guest })

      const { body } = await ownerBookings()
      const ours = body.filter((item) => [shortId, longId].includes(item.meetingType.id))

      expect(ours.map((item) => item.start)).toEqual([
        '2026-12-25T09:00:00.000Z',
        '2026-12-26T07:00:00.000Z',
        '2026-12-26T08:00:00.000Z',
      ])
      const starts = body.map((item) => item.start)
      expect(starts).toEqual(starts.toSorted((a, b) => Date.parse(a) - Date.parse(b)))
    })

    it('returns the meeting type, interval and guest data of each booking', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
      const meetingTypeId = await createdMeetingTypeId(60)
      await createBooking({ meetingTypeId, start: '2026-12-24T12:00:00.000Z', ...guest })

      const { body } = await ownerBookings()

      expect(body.find((item) => item.meetingType.id === meetingTypeId)).toEqual({
        meetingType: {
          id: meetingTypeId,
          title: validMeetingType.title,
          durationMinutes: 60,
        },
        start: '2026-12-24T12:00:00.000Z',
        end: '2026-12-24T13:00:00.000Z',
        ...guest,
      })
    })
  })
})
