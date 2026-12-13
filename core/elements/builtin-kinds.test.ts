import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from './builtin-kinds'

const BY_PRIORITY_HIGH_TO_LOW = [
  'furniture',
  'opening',
  'chimney',
  'wall',
  'dimension',
  'roof',
  'stair',
  'porch',
  'room',
  'underlay',
]

describe('BUILTIN_ELEMENT_KINDS', () => {
  it('registers the ten built-in element kinds, the older seven first', () => {
    expect(BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.id)).toEqual([
      'wall',
      'room',
      'opening',
      'dimension',
      'stair',
      'furniture',
      'underlay',
      'chimney',
      'roof',
      'porch',
    ])
  })

  it('ranks the kinds for a hit from furniture down to the underlay', () => {
    const ranked = [...BUILTIN_ELEMENT_KINDS.kinds].sort((a, b) => b.hitPriority - a.hitPriority)

    expect(ranked.map((kind) => kind.id)).toEqual(BY_PRIORITY_HIGH_TO_LOW)
  })

  it('gives no two kinds the same hit priority', () => {
    const priorities = BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.hitPriority)

    expect(new Set(priorities).size).toBe(BUILTIN_ELEMENT_KINDS.kinds.length)
  })
})
