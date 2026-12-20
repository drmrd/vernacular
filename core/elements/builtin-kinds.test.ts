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
  ['bay', true, false],
  ['opening', true, false],
  ['room', false, false],
]

function rankedKinds(): string[] {
  return [...BUILTIN_ELEMENT_KINDS.kinds]
    .sort((a, b) => b.hitPriority - a.hitPriority)
    .map((kind) => kind.id)
}

describe('BUILTIN_ELEMENT_KINDS', () => {
  it('registers the eleven built-in element kinds, the older seven first', () => {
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
      'bay',
    ])
  })

  it('ranks the kinds for a hit from furniture down to the underlay, the bay aside', () => {
    const ranked = rankedKinds().filter((id) => id !== 'bay')

    expect(ranked).toEqual(BY_PRIORITY_HIGH_TO_LOW)
  })

  it('ranks a bay above the wall that hosts it and directly beside the openings that stand on it', () => {
    const ranked = rankedKinds()

    expect(ranked.indexOf('bay')).toBeLessThan(ranked.indexOf('wall'))
    expect(Math.abs(ranked.indexOf('bay') - ranked.indexOf('opening'))).toBe(1)
    expect(ranked.indexOf('furniture')).toBe(0)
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
