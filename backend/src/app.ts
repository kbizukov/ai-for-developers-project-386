import { Hono } from 'hono'
import { z } from 'zod'
import { computeSlots } from './slots.ts'

interface MeetingType {
  id: string
  title: string
  description: string
  durationMinutes: number
  createdAt: string
}

const createMeetingTypeSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().max(500),
  durationMinutes: z
    .number()
    .int()
    .min(15)
    .max(240)
    .refine((value) => value % 15 === 0),
})

const meetingTypes: MeetingType[] = []

export const app = new Hono()

app.get('/api/health', (c) => c.json({ status: 'ok' }))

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
  const meetingType = meetingTypes.find((item) => item.id === c.req.param('id'))

  if (!meetingType) {
    return c.json({ error: { code: 'not_found', message: 'Тип встречи не найден' } }, 404)
  }

  return c.json(computeSlots(meetingType.durationMinutes, new Date()))
})
