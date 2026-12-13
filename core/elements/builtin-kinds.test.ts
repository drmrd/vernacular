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

const EDIT_FUNCTIONS_BY_KIND: ReadonlyArray<readonly [string, boolean, boolean]> = [
  ['wall', true, true],
  ['dimension', true, true],
  ['stair', true, true],
  ['furniture', true, true],
  ['underlay', true, true],
  ['chimney', true, true],
  ['roof', true, true],
  ['porch', true, true],
  ['opening', true, false],
  ['room', false, false],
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

  it.each(EDIT_FUNCTIONS_BY_KIND)(
    'gives the %s kind remove: %s and translate: %s',
    (id, removes, translates) => {
      const kind = BUILTIN_ELEMENT_KINDS.kind(id)

      expect(kind?.remove !== undefined).toBe(removes)
      expect(kind?.translate !== undefined).toBe(translates)
    },
  )

  it('gives no two kinds the same hit priority', () => {
    const priorities = BUILTIN_ELEMENT_KINDS.kinds.map((kind) => kind.hitPriority)

    expect(new Set(priorities).size).toBe(BUILTIN_ELEMENT_KINDS.kinds.length)
  })
})
