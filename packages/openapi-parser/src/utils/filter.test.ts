import { describe, expect, it } from 'vitest'

import { filter } from './filter'

const isPublic = (schema: Record<string, any>) => !schema?.['x-internal']

describe('filter', () => {
  it('keeps everything when the callback accepts every schema', () => {
    const specification = {
      openapi: '3.1.0',
      info: { title: 'Example', version: '1.0.0' },
      tags: [{ name: 'a' }, { name: 'b' }],
      paths: {},
    }

    expect(filter(specification, () => true).specification).toEqual(specification)
  })

  it('removes rejected objects from the specification', () => {
    const result = filter(
      {
        openapi: '3.1.0',
        info: { title: 'Example', version: '1.0.0' },
        paths: {
          '/a': { get: { 'x-internal': true, responses: {} } },
          '/b': { get: { responses: {} } },
        },
      },
      isPublic,
    )

    expect(JSON.parse(JSON.stringify(result.specification)).paths['/a']).toEqual({})
    expect(result.specification.paths['/b']).toEqual({ get: { responses: {} } })
  })

  it('removes rejected items from arrays instead of leaving holes', () => {
    const result = filter(
      {
        openapi: '3.1.0',
        info: { title: 'Example', version: '1.0.0' },
        servers: [{ url: 'https://internal.example.com', 'x-internal': true }, { url: 'https://api.example.com' }],
        security: [{ internalKey: [], 'x-internal': true }, { apiKey: [] }],
        tags: [{ name: 'a', 'x-internal': true }, { name: 'b' }, { name: 'c', 'x-internal': true }],
        paths: {
          '/a': {
            get: {
              parameters: [
                { name: 'p', 'x-internal': true, in: 'query' },
                { name: 'q', in: 'query' },
              ],
              responses: {},
            },
          },
        },
      },
      isPublic,
    )

    expect(result.specification.servers).toEqual([{ url: 'https://api.example.com' }])
    expect(result.specification.security).toEqual([{ apiKey: [] }])
    expect(result.specification.tags).toEqual([{ name: 'b' }])
    expect(result.specification.paths['/a'].get.parameters).toEqual([{ name: 'q', in: 'query' }])
    expect(JSON.stringify(result.specification)).not.toContain('null')
  })

  it('does not modify the input specification', () => {
    const specification = {
      openapi: '3.1.0',
      info: { title: 'Example', version: '1.0.0' },
      tags: [{ name: 'a', 'x-internal': true }, { name: 'b' }],
      paths: {},
    }
    const copy = structuredClone(specification)

    filter(specification, isPublic)

    expect(specification).toEqual(copy)
  })
})
