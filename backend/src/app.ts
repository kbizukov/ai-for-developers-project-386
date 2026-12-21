import { Hono, type Context } from 'hono'
import { serveStatic } from '@hono/node-server/serve-static'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'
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

function errorResponse(
  c: Context,
  status: 400 | 404 | 409,
  code: 'invalid_request' | 'not_found' | 'conflict',
  message: string,
) {
  return c.json({ error: { code, message } }, status)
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
    return errorResponse(c, 400, 'invalid_request', 'Некорректные данные типа встречи')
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
    return errorResponse(c, 400, 'invalid_request', 'Некорректный идентификатор типа встречи')
  }

  const meetingType = meetingTypes.find((item) => item.id === id.data)

  if (!meetingType) {
    return errorResponse(c, 404, 'not_found', 'Тип встречи не найден')
  }

  return c.json(freeSlots(meetingType, new Date()))
})

app.post('/api/bookings', async (c) => {
  const parsed = createBookingSchema.safeParse(await c.req.json().catch(() => null))

  if (!parsed.success) {
    return errorResponse(c, 400, 'invalid_request', 'Некорректные данные записи')
  }

  const { meetingTypeId, guestName, guestEmail } = parsed.data
  const meetingType = meetingTypes.find((item) => item.id === meetingTypeId)

  if (!meetingType) {
    return errorResponse(c, 404, 'not_found', 'Тип встречи не найден')
  }

  const start = new Date(parsed.data.start).toISOString()
  const now = new Date()
  const slot = freeSlots(meetingType, now).find((item) => item.start === start)

  if (!slot) {
    return errorResponse(c, 409, 'conflict', 'Слот уже занят или недоступен для записи')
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

const frontendRoot = relative(
  process.cwd(),
  fileURLToPath(new URL('../../frontend/dist', import.meta.url)),
)

app.use('*', serveStatic({ root: frontendRoot }))
app.get(
  '*',
  serveStatic({
    root: frontendRoot,
    rewriteRequestPath: (path) =>
      path === '/api' || path.startsWith('/api/') || /\.[^/]+$/.test(path) ? path : '/index.html',
  }),
)
