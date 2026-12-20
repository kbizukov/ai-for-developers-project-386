import { Hono } from 'hono'
import { computeSlots } from './slots.ts'

interface MeetingType {
  id: string
  title: string
  description: string
  durationMinutes: number
  createdAt: string
}

const meetingTypes: MeetingType[] = [
  {
    id: '6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01',
    title: 'Консультация',
    description: 'Короткий разговор о вашей задаче и следующих шагах.',
    durationMinutes: 45,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: '6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e02',
    title: 'Разбор задачи по созвону',
    description: 'Разбираем конкретную задачу вместе и ищем решение.',
    durationMinutes: 60,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
]

export const app = new Hono()

app.get('/api/health', (c) => c.json({ status: 'ok' }))

app.get('/api/meeting-types', (c) => c.json(meetingTypes))

app.get('/api/meeting-types/:id/slots', (c) => {
  const meetingType = meetingTypes.find((item) => item.id === c.req.param('id'))

  if (!meetingType) {
    return c.json({ error: { code: 'not_found', message: 'Тип встречи не найден' } }, 404)
  }

  return c.json(computeSlots(meetingType.durationMinutes, new Date()))
})
