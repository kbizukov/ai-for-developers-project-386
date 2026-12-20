import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { app } from '../app.ts'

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

interface OpenApiDocument {
  paths: Record<
    string,
    { get: { responses: Record<string, { content: Record<string, { schema: SchemaObject }> }> } }
  >
  components: { schemas: Record<string, SchemaObject> }
}

const spec = parse(
  readFileSync(fileURLToPath(new URL('../../../api/openapi.yaml', import.meta.url)), 'utf8'),
) as OpenApiDocument

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const UTC_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/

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

describe('contract: GET /api/meeting-types', () => {
  const success =
    spec.paths['/api/meeting-types'].get.responses['200'].content['application/json'].schema

  it('answers 200 with JSON and a body matching the documented schema', async () => {
    const response = await app.request('/api/meeting-types')
    const body: unknown = await response.json()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(Array.isArray(body) && body.length > 0).toBe(true)
    expect(findProblems(success, body, 'body')).toEqual([])
  })
})
