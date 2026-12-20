import { describe, expect, it } from 'vitest'
import { app } from '../app.ts'

describe('api', () => {
  it('answers the health check', async () => {
    const response = await app.request('/api/health')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok' })
  })

  it('lists meeting types', async () => {
    const response = await app.request('/api/meeting-types')
    const meetingTypes = (await response.json()) as { title: string }[]

    expect(response.status).toBe(200)
    expect(meetingTypes.map((item) => item.title)).toEqual([
      'Консультация',
      'Разбор задачи по созвону',
    ])
  })

  it('returns free slots for a meeting type', async () => {
    const response = await app.request(
      '/api/meeting-types/6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01/slots',
    )
    const slots = (await response.json()) as { start: string; end: string }[]

    expect(response.status).toBe(200)
    expect(slots.length).toBeGreaterThan(0)
    expect(Object.keys(slots[0]).sort()).toEqual(['end', 'start'])
  })

  it('answers 404 for an unknown meeting type', async () => {
    const response = await app.request('/api/meeting-types/unknown/slots')

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: { code: 'not_found', message: 'Тип встречи не найден' },
    })
  })
})
