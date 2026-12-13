// core/elements/element-kind.test.ts
import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from './element-kind'
import { testElementKind } from './element-kind-test-support'
import type { ElementKind } from './element-kind'

function kindNamed(id: string): ElementKind {
  return testElementKind({ id })
}

describe('createElementKindRegistry', () => {
  it('lists the kinds in the order given and finds each by its id', () => {
    const a = kindNamed('a')
    const b = kindNamed('b')

    const registry = createElementKindRegistry([a, b])

    expect(registry.kinds).toEqual([a, b])
    expect(registry.kind('a')).toBe(a)
  })

  it('gives undefined for a kind id that is not registered', () => {
    const registry = createElementKindRegistry([kindNamed('a')])

    expect(registry.kind('missing')).toBeUndefined()
  })

  it('throws when two kinds share an id', () => {
    expect(() => createElementKindRegistry([kindNamed('a'), kindNamed('a')])).toThrow(
      'Element kind "a" is registered twice',
    )
  })

  it.each(['a:b', ''])('throws when the kind id %j is not valid', (id) => {
    expect(() => createElementKindRegistry([kindNamed(id)])).toThrow(
      `Element kind id "${id}" is not valid`,
    )
  })

  it('holds no kinds and throws nothing when it is empty', () => {
    const registry = createElementKindRegistry([])

    expect(registry.kinds).toEqual([])
  })
})
