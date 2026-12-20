import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parse } from 'yaml'
import { app, resetStore } from '../app.ts'

beforeEach(() => {
  resetStore()
})

interface SchemaObject {
  type?: string
  format?: string
  required?: string[]
  properties?: Record<string, SchemaObject>
  items?: SchemaObject
  minLength?: number
  maxLength?: number
  minimum?: number
  maximum?: number
  $ref?: string
}

type Responses = Record<string, { content: Record<string, { schema: SchemaObject }> }>

interface OpenApiDocument {
  paths: {
    '/api/meeting-types': {
      get: { responses: Responses }
      post: {
        requestBody: { content: Record<string, { schema: SchemaObject }> }
        responses: Responses
      }
    }
    '/api/meeting-types/{id}/slots': {
      get: { responses: Responses }
    }
    '/api/bookings': {
      post: {
        requestBody: { content: Record<string, { schema: SchemaObject }> }
        responses: Responses
      }
    }
    '/api/owner/bookings': {
      get: { responses: Responses }
    }
    '/api/health': {
      get: { responses: Responses }
    }
    '/api/booking-window': {
      get: { responses: Responses }
    }
  }
  components: { schemas: Record<string, SchemaObject> }
}

const spec = parse(
  readFileSync(fileURLToPath(new URL('../../../api/openapi.yaml', import.meta.url)), 'utf8'),
) as OpenApiDocument

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const UTC_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/

function resolve(schema: SchemaObject): SchemaObject {
  if (!schema.$ref) {
    return schema
  }
  return spec.components.schemas[schema.$ref.split('/').at(-1) ?? ''] ?? {}
}

function findProblems(schema: SchemaObject, value: unknown, path: string): string[] {
  const resolved = resolve(schema)

  if (resolved.type === 'array') {
    if (!Array.isArray(value)) {
      return [`${path}: expected array`]
    }
    return value.flatMap((item, index) =>
      findProblems(resolved.items ?? {}, item, `${path}[${index}]`),
    )
  }

  if (resolved.type === 'object') {
    if (typeof value !== 'object' || value === null) {
      return [`${path}: expected object`]
    }
    const properties = Object.keys(resolved.properties ?? {})
    const problems: string[] = []
    if (JSON.stringify(Object.keys(value).sort()) !== JSON.stringify([...properties].sort())) {
      problems.push(
        `${path}: keys ${Object.keys(value).join(',')} differ from ${properties.join(',')}`,
      )
    }
    for (const key of properties) {
      problems.push(
        ...findProblems(
          resolved.properties?.[key] ?? {},
          (value as Record<string, unknown>)[key],
          `${path}.${key}`,
        ),
      )
    }
    return problems
  }

  if (resolved.type === 'string') {
    if (typeof value !== 'string') {
      return [`${path}: expected string`]
    }
    const problems: string[] = []
    if (resolved.format === 'uuid' && !UUID.test(value)) {
      problems.push(`${path}: not a uuid`)
    }
    if (resolved.format === 'date-time' && !UTC_DATE_TIME.test(value)) {
      problems.push(`${path}: not a UTC date-time`)
    }
    if (resolved.format === 'date' && !CALENDAR_DATE.test(value)) {
      problems.push(`${path}: not a YYYY-MM-DD date`)
    }
    if (resolved.minLength !== undefined && value.length < resolved.minLength) {
      problems.push(`${path}: shorter than ${resolved.minLength}`)
    }
    if (resolved.maxLength !== undefined && value.length > resolved.maxLength) {
      problems.push(`${path}: longer than ${resolved.maxLength}`)
    }
    return problems
  }

  if (resolved.type === 'integer') {
    if (!Number.isInteger(value)) {
      return [`${path}: expected integer`]
    }
    const number = value as number
    const problems: string[] = []
    if (resolved.minimum !== undefined && number < resolved.minimum) {
      problems.push(`${path}: below ${resolved.minimum}`)
    }
    if (resolved.maximum !== undefined && number > resolved.maximum) {
      problems.push(`${path}: above ${resolved.maximum}`)
    }
    return problems
  }

  return [`${path}: unsupported schema type ${resolved.type}`]
}

describe('contract: GET /api/health', () => {
  const success = spec.paths['/api/health'].get.responses['200'].content['application/json'].schema

  it('answers 200 with the documented body', async () => {
    const response = await app.request('/api/health')
    const body: unknown = await response.json()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(findProblems(success, body, 'body')).toEqual([])
    expect(body).toEqual({ status: 'ok' })
  })
})

describe('contract: GET /api/meeting-types', () => {
  const success =
    spec.paths['/api/meeting-types'].get.responses['200'].content['application/json'].schema

  it('answers 200 with JSON and a body matching the documented schema', async () => {
    await app.request('/api/meeting-types', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Консультация', description: '', durationMinutes: 45 }),
    })

    const response = await app.request('/api/meeting-types')
    const body: unknown = await response.json()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(Array.isArray(body) && body.length > 0).toBe(true)
    expect(findProblems(success, body, 'body')).toEqual([])
  })
})

describe('contract: POST /api/meeting-types', () => {
  const operation = spec.paths['/api/meeting-types'].post
  const requestSchema = operation.requestBody.content['application/json'].schema
  const created = operation.responses['201'].content['application/json'].schema
  const badRequest = operation.responses['400'].content['application/json'].schema

  const validBody = {
    title: 'Консультация',
    description: 'Короткий разговор о задаче',
    durationMinutes: 45,
  }

  function post(body: unknown) {
    return app.request('/api/meeting-types', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  }

  it('answers 201 with a body matching the documented schema', async () => {
    expect(findProblems(requestSchema, validBody, 'request')).toEqual([])

    const response = await post(validBody)
    const body: unknown = await response.json()

    expect(response.status).toBe(201)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(findProblems(created, body, 'body')).toEqual([])
  })

  it.each([
    ['empty title', { ...validBody, title: '' }],
    ['whitespace-only title', { ...validBody, title: '   ' }],
    ['title longer than 100 characters', { ...validBody, title: 'а'.repeat(101) }],
    ['description longer than 500 characters', { ...validBody, description: 'а'.repeat(501) }],
    ['duration below 15', { ...validBody, durationMinutes: 10 }],
    ['duration above 240', { ...validBody, durationMinutes: 255 }],
    ['duration not a multiple of 15', { ...validBody, durationMinutes: 50 }],
    ['fractional duration', { ...validBody, durationMinutes: 45.5 }],
    ['missing title', { description: '', durationMinutes: 45 }],
    ['string duration', { ...validBody, durationMinutes: '45' }],
  ])('answers 400 with the documented error for %s', async (_name, body) => {
    const response = await post(body)
    const json: unknown = await response.json()

    expect(response.status).toBe(400)
    expect(findProblems(badRequest, json, 'body')).toEqual([])
    expect((json as { error: { code: string } }).error.code).toBe('invalid_request')
  })
})

describe('contract: GET /api/meeting-types/{id}/slots', () => {
  const operation = spec.paths['/api/meeting-types/{id}/slots'].get
  const success = operation.responses['200'].content['application/json'].schema
  const notFound = operation.responses['404'].content['application/json'].schema
  const badRequest = operation.responses['400'].content['application/json'].schema

  async function createMeetingTypeId() {
    const created = await app.request('/api/meeting-types', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Консультация', description: '', durationMinutes: 45 }),
    })
    return ((await created.json()) as { id: string }).id
  }

  it('answers 200 with a non-empty array of slots matching the documented schema', async () => {
    const id = await createMeetingTypeId()

    const response = await app.request(`/api/meeting-types/${id}/slots`)
    const body: unknown = await response.json()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(Array.isArray(body) && body.length > 0).toBe(true)
    expect(findProblems(success, body, 'body')).toEqual([])
  })

  it('accepts an empty array as a 200 body', () => {
    expect(findProblems(success, [], 'body')).toEqual([])
  })

  it('answers 404 with the documented error for an unknown meeting type', async () => {
    const response = await app.request(
      '/api/meeting-types/6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01/slots',
    )
    const body: unknown = await response.json()

    expect(response.status).toBe(404)
    expect(findProblems(notFound, body, 'body')).toEqual([])
    expect((body as { error: { code: string } }).error.code).toBe('not_found')
  })

  it('answers 400 with the documented error for an id that is not a UUID', async () => {
    const response = await app.request('/api/meeting-types/unknown/slots')
    const body: unknown = await response.json()

    expect(response.status).toBe(400)
    expect(findProblems(badRequest, body, 'body')).toEqual([])
    expect((body as { error: { code: string } }).error.code).toBe('invalid_request')
  })
})

describe('contract: POST /api/bookings', () => {
  const operation = spec.paths['/api/bookings'].post
  const requestSchema = operation.requestBody.content['application/json'].schema
  const created = operation.responses['201'].content['application/json'].schema
  const badRequest = operation.responses['400'].content['application/json'].schema

  async function createMeetingTypeWithFirstSlot() {
    const created = await app.request('/api/meeting-types', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Консультация', description: '', durationMinutes: 45 }),
    })
    const meetingTypeId = ((await created.json()) as { id: string }).id
    const slots = (await (
      await app.request(`/api/meeting-types/${meetingTypeId}/slots`)
    ).json()) as {
      start: string
    }[]
    return { meetingTypeId, start: slots[0].start }
  }

  function post(body: unknown) {
    return app.request('/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  }

  it('answers 201 with a body matching the documented schema', async () => {
    const { meetingTypeId, start } = await createMeetingTypeWithFirstSlot()
    const requestBody = {
      meetingTypeId,
      start,
      guestName: 'Иван Петров',
      guestEmail: 'ivan@example.com',
    }
    expect(findProblems(requestSchema, requestBody, 'request')).toEqual([])

    const response = await post(requestBody)
    const body: unknown = await response.json()

    expect(response.status).toBe(201)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(findProblems(created, body, 'body')).toEqual([])
  })

  it.each([
    ['empty guest name', { guestName: '' }],
    ['whitespace-only guest name', { guestName: '   ' }],
    ['guest name longer than 100 characters', { guestName: 'а'.repeat(101) }],
    ['invalid guest email', { guestEmail: 'ivan.example.com' }],
    ['meetingTypeId that is not a UUID', { meetingTypeId: 'unknown' }],
    ['start that is not a UTC timestamp', { start: '2026-12-19 07:00' }],
    ['start with a non-UTC offset', { start: '2026-12-19T10:00:00+03:00' }],
    ['missing meetingTypeId', { meetingTypeId: undefined }],
  ])('answers 400 with the documented error for %s', async (_name, override) => {
    const { meetingTypeId, start } = await createMeetingTypeWithFirstSlot()

    const response = await post({
      meetingTypeId,
      start,
      guestName: 'Иван Петров',
      guestEmail: 'ivan@example.com',
      ...override,
    })
    const json: unknown = await response.json()

    expect(response.status).toBe(400)
    expect(findProblems(badRequest, json, 'body')).toEqual([])
    expect((json as { error: { code: string } }).error.code).toBe('invalid_request')
  })

  it('answers 404 with the documented error for an unknown meeting type', async () => {
    const notFound = operation.responses['404'].content['application/json'].schema
    const { start } = await createMeetingTypeWithFirstSlot()

    const response = await post({
      meetingTypeId: '6f1c2a10-1b7e-4c8a-9d2e-3a5b7c9d1e01',
      start,
      guestName: 'Иван Петров',
      guestEmail: 'ivan@example.com',
    })
    const json: unknown = await response.json()

    expect(response.status).toBe(404)
    expect(findProblems(notFound, json, 'body')).toEqual([])
    expect(json).toEqual({ error: { code: 'not_found', message: 'Тип встречи не найден' } })
  })

  describe('409 conflict', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it.each([
      ['an already booked slot', '2026-12-19T07:00:00.000Z', true],
      ['a start that is not on the 30-minute step', '2026-12-19T07:10:00.000Z', false],
      ['a start in the past', '2026-12-18T07:00:00.000Z', false],
      ['a start outside the window', '2027-01-02T07:00:00.000Z', false],
      ['a start outside working hours', '2026-12-19T06:00:00.000Z', false],
      ['a slot that ends after 18:00', '2026-12-19T14:30:00.000Z', false],
    ])('answers 409 with the documented error for %s', async (_name, start, bookFirst) => {
      const conflict = operation.responses['409'].content['application/json'].schema
      const created = await app.request('/api/meeting-types', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'Консультация', description: '', durationMinutes: 45 }),
      })
      const requestBody = {
        meetingTypeId: ((await created.json()) as { id: string }).id,
        start,
        guestName: 'Иван Петров',
        guestEmail: 'ivan@example.com',
      }
      if (bookFirst) {
        await post(requestBody)
      }

      const response = await post(requestBody)
      const json: unknown = await response.json()

      expect(response.status).toBe(409)
      expect(response.headers.get('content-type')).toContain('application/json')
      expect(findProblems(conflict, json, 'body')).toEqual([])
      expect(json).toEqual({
        error: { code: 'conflict', message: 'Слот уже занят или недоступен для записи' },
      })
    })
  })
})

describe('contract: GET /api/owner/bookings', () => {
  const operation = spec.paths['/api/owner/bookings'].get
  const success = operation.responses['200'].content['application/json'].schema

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  async function createMeetingTypeId(durationMinutes: number) {
    const created = await app.request('/api/meeting-types', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Консультация', description: '', durationMinutes }),
    })
    return ((await created.json()) as { id: string }).id
  }

  async function book(meetingTypeId: string, start: string) {
    return app.request('/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        meetingTypeId,
        start,
        guestName: 'Иван Петров',
        guestEmail: 'ivan@example.com',
      }),
    })
  }

  it('answers 200 with an array of upcoming bookings matching the documented schema', async () => {
    const meetingTypeId = await createMeetingTypeId(45)
    await book(meetingTypeId, '2026-12-28T07:00:00.000Z')

    const response = await app.request('/api/owner/bookings')
    const body: unknown = await response.json()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(Array.isArray(body) && body.length > 0).toBe(true)
    expect(findProblems(success, body, 'body')).toEqual([])
  })

  it('accepts an empty array as a 200 body', () => {
    expect(findProblems(success, [], 'body')).toEqual([])
  })

  it('orders bookings by start ascending across meeting types', async () => {
    const shortId = await createMeetingTypeId(45)
    const longId = await createMeetingTypeId(60)
    await book(shortId, '2026-12-30T07:00:00.000Z')
    await book(longId, '2026-12-29T09:00:00.000Z')
    await book(shortId, '2026-12-29T07:00:00.000Z')

    const body = (await (await app.request('/api/owner/bookings')).json()) as {
      start: string
    }[]
    const starts = body.map((item) => item.start)

    expect(starts).toEqual([...starts].sort())
    expect(starts.indexOf('2026-12-29T07:00:00.000Z')).toBeLessThan(
      starts.indexOf('2026-12-29T09:00:00.000Z'),
    )
    expect(starts.indexOf('2026-12-29T09:00:00.000Z')).toBeLessThan(
      starts.indexOf('2026-12-30T07:00:00.000Z'),
    )
  })
})

describe('contract: GET /api/booking-window', () => {
  const success =
    spec.paths['/api/booking-window'].get.responses['200'].content['application/json'].schema

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T00:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('answers 200 with 14 dates matching the documented schema', async () => {
    const response = await app.request('/api/booking-window')
    const body: unknown = await response.json()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(findProblems(success, body, 'body')).toEqual([])
    expect((body as { days: string[] }).days).toHaveLength(14)
    expect((body as { days: string[] }).days[0]).toBe('2026-12-19')
  })
})
