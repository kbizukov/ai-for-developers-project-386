import { Hono } from 'hono'
import { z } from 'zod'
import { computeSlots, computeWindowDays } from './slots.ts'

interface MeetingType {
  id: string
  title: string
  description: string
  durationMinutes: number
  createdAt: string
}

const createMeetingTypeSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().max(500),
  durationMinutes: z
    .number()
    .int()
    .min(15)
    .max(240)
    .refine((value) => value % 15 === 0),
})

interface Booking {
  id: string
  meetingTypeId: string
  start: string
  end: string
  guestName: string
  guestEmail: string
  createdAt: string
}

const createBookingSchema = z.object({
  meetingTypeId: z.uuid(),
  start: z.iso.datetime(),
  guestName: z.string().trim().min(1).max(100),
  guestEmail: z.email(),
})

const meetingTypes: MeetingType[] = []
const bookings: Booking[] = []

export function resetStore() {
  meetingTypes.length = 0
  bookings.length = 0
}

function freeSlots(meetingType: MeetingType, now: Date) {
  return computeSlots(meetingType.durationMinutes, now).filter(
    (slot) =>
      !bookings.some(
        (booking) =>
          Date.parse(slot.start) < Date.parse(booking.end) &&
          Date.parse(booking.start) < Date.parse(slot.end),
      ),
  )
}

export const app = new Hono()

app.get('/api/health', (c) => c.json({ status: 'ok' }))

app.get('/api/booking-window', (c) => c.json({ days: computeWindowDays(new Date()) }))

app.get('/api/meeting-types', (c) => c.json(meetingTypes))

app.post('/api/meeting-types', async (c) => {
  const parsed = createMeetingTypeSchema.safeParse(await c.req.json().catch(() => null))

  if (!parsed.success) {
    return c.json(
      { error: { code: 'invalid_request', message: 'Некорректные данные типа встречи' } },
      400,
    )
  }

  const meetingType: MeetingType = {
    id: crypto.randomUUID(),
    ...parsed.data,
    createdAt: new Date().toISOString(),
  }
  meetingTypes.push(meetingType)

  return c.json(meetingType, 201)
})

app.get('/api/meeting-types/:id/slots', (c) => {
  const id = z.uuid().safeParse(c.req.param('id'))

  if (!id.success) {
    return c.json(
      { error: { code: 'invalid_request', message: 'Некорректный идентификатор типа встречи' } },
      400,
    )
  }

  const meetingType = meetingTypes.find((item) => item.id === id.data)

  if (!meetingType) {
    return c.json({ error: { code: 'not_found', message: 'Тип встречи не найден' } }, 404)
  }

  return c.json(freeSlots(meetingType, new Date()))
})

app.post('/api/bookings', async (c) => {
  const parsed = createBookingSchema.safeParse(await c.req.json().catch(() => null))

  if (!parsed.success) {
    return c.json(
      { error: { code: 'invalid_request', message: 'Некорректные данные записи' } },
      400,
    )
  }

  const { meetingTypeId, guestName, guestEmail } = parsed.data
  const meetingType = meetingTypes.find((item) => item.id === meetingTypeId)

  if (!meetingType) {
    return c.json({ error: { code: 'not_found', message: 'Тип встречи не найден' } }, 404)
  }

  const start = new Date(parsed.data.start).toISOString()
  const now = new Date()
  const slot = freeSlots(meetingType, now).find((item) => item.start === start)

  if (!slot) {
    return c.json(
      { error: { code: 'conflict', message: 'Слот уже занят или недоступен для записи' } },
      409,
    )
  }

  const booking: Booking = {
    id: crypto.randomUUID(),
    meetingTypeId,
    start: slot.start,
    end: slot.end,
    guestName,
    guestEmail,
    createdAt: now.toISOString(),
  }
  bookings.push(booking)

  return c.json(booking, 201)
})

app.get('/api/owner/bookings', (c) => {
  const now = Date.now()
  const upcoming = bookings
    .filter((booking) => Date.parse(booking.end) > now)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .flatMap((booking) => {
      const meetingType = meetingTypes.find((item) => item.id === booking.meetingTypeId)

      if (!meetingType) {
        return []
      }

      return [
        {
          meetingType: {
            id: meetingType.id,
            title: meetingType.title,
            durationMinutes: meetingType.durationMinutes,
          },
          start: booking.start,
          end: booking.end,
          guestName: booking.guestName,
          guestEmail: booking.guestEmail,
        },
      ]
    })

  return c.json(upcoming)
})
