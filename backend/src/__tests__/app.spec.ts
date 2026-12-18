import { describe, expect, it } from 'vitest'
import { app } from '../app.ts'

describe('api', () => {
  it('answers the health check', async () => {
    const response = await app.request('/api/health')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok' })
  })
})
