import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { app } from '../app.ts'

const builtIndex = fileURLToPath(new URL('../../../frontend/dist/index.html', import.meta.url))

describe.skipIf(!existsSync(builtIndex))('frontend shell', () => {
  it('serves the guest page at the root path', async () => {
    const response = await app.request('/')

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/html')
  })

  it('serves the owner page directly', async () => {
    const response = await app.request('/owner')

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/html')
  })
})
