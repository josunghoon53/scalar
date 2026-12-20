import { describe, expect, it } from 'vitest'

import { traverse } from './traverse'

describe('traverse', () => {
  it('applies transform function to a flat object', () => {
    const definition = { a: 1, b: 2 }
    const transform = (schema: any) => {
      return Object.fromEntries(
        Object.entries(schema).map(([key, value]) => {
          if (typeof value !== 'number') {
            return [key, value]
          }

          return [key, value * 2]
        }),
      )
    }

    const result = traverse(definition, transform)
    expect(result).toEqual({ a: 2, b: 4 })
  })

  it('applies transform function to nested objects', () => {
    const definition = { a: { b: 2, c: 3 }, d: 4 }
    const transform = (schema: any) => {
      return Object.fromEntries(
        Object.entries(schema).map(([key, value]) => {
          if (typeof value === 'object' && value !== null) {
            return [key, value]
          }

          if (typeof value !== 'number') {
            return [key, value]
          }

          return [key, value * 2]
        }),
      )
    }
    const result = traverse(definition, transform)
    expect(result).toEqual({ a: { b: 4, c: 6 }, d: 8 })
  })

  it('applies transform function to arrays within objects', () => {
    const definition = { a: [1, 2, { b: 3 }], c: 4 }
    const transform = (schema: any) => {
      return Object.fromEntries(
        Object.entries(schema).map(([key, value]) => {
          if (Array.isArray(value)) {
            return [key, value.map((v: any) => (typeof v === 'number' ? v * 2 : v))]
          }

          if (typeof value !== 'number') {
            return [key, value]
          }

          return [key, value * 2]
        }),
      )
    }

    const result = traverse(definition, transform)

    expect(result).toEqual({ a: [2, 4, { b: 6 }], c: 8 })
  })

  it('handles empty objects', () => {
    const definition = {}
    const transform = (schema: any) => schema
    const result = traverse(definition, transform)

    expect(result).toEqual({})
  })

  it('handles objects with null values', () => {
    const definition = { a: null, b: 2 }
    const transform = (schema: any) => schema
    const result = traverse(definition, transform)

    expect(result).toEqual({ a: null, b: 2 })
  })

  it('removes array items the transform rejects', () => {
    const definition = { tags: [{ name: 'a', hidden: true }, { name: 'b' }, { name: 'c', hidden: true }] }
    const transform = (schema: any) => (schema.hidden ? undefined : schema)

    const result = traverse(definition, transform)

    expect(result).toEqual({ tags: [{ name: 'b' }] })
    expect(result.tags).toHaveLength(1)
  })

  it('removes rejected items in arrays nested in objects inside arrays', () => {
    const definition = { a: [{ b: [{ x: 1, hidden: true }, { x: 2 }] }] }
    const transform = (schema: any) => (schema.hidden ? undefined : schema)

    expect(traverse(definition, transform)).toEqual({ a: [{ b: [{ x: 2 }] }] })
  })

  it('keeps null and primitive array items', () => {
    const definition = { a: [null, 1, 'two', false, 0, '', { b: 1 }] }
    const transform = (schema: any) => schema

    const result = traverse(definition, transform)

    expect(result.a).toEqual([null, 1, 'two', false, 0, '', { b: 1 }])
    expect(result.a).toHaveLength(7)
  })

  it('only treats undefined as rejected, not null', () => {
    const definition = { a: [{ x: 1 }, { x: 2 }] }
    const transform = (schema: any) => (schema.x === 1 ? null : schema)

    expect(traverse(definition, transform as any).a).toEqual([null, { x: 2 }])
  })

  it('keeps undefined entries that were already in the input array', () => {
    const definition = { a: [undefined, { b: 1 }] }
    const transform = (schema: any) => schema

    expect(traverse(definition, transform).a).toHaveLength(2)
  })

  it('does not traverse arrays nested directly in arrays', () => {
    const definition = { a: [[{ hidden: true }], { hidden: true }, { b: 1 }] }
    const transform = (schema: any) => (schema.hidden ? undefined : schema)

    expect(traverse(definition, transform)).toEqual({ a: [[{ hidden: true }], { b: 1 }] })
  })

  it('passes the path of the original index to the transform', () => {
    const paths: string[] = []
    const definition = { a: [{ hidden: true }, { b: 1 }, { c: 2 }] }
    const transform = (schema: any, path?: string[]) => {
      paths.push((path ?? []).join('.'))
      return schema.hidden ? undefined : schema
    }

    traverse(definition, transform)

    expect(paths).toEqual(['a.0', 'a.1', 'a.2', ''])
  })

  it('removes rejected object properties', () => {
    const definition = { keep: { a: 1 }, drop: { hidden: true } }
    const transform = (schema: any) => (schema.hidden ? undefined : schema)

    const result = traverse(definition, transform)

    expect(JSON.parse(JSON.stringify(result))).toEqual({ keep: { a: 1 } })
  })

  it('does not modify the input', () => {
    const definition = { a: [{ hidden: true }, { b: 1 }] }
    const copy = structuredClone(definition)

    traverse(definition, (schema: any) => (schema.hidden ? undefined : schema))

    expect(definition).toEqual(copy)
  })
})
