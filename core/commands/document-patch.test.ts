import { describe, expect, it } from 'vitest'
import {
  mergedPatch,
  patchBetween,
  restoreAfter,
  restoreBefore,
  type DocumentPatch,
  type SliceChange,
} from './document-patch'

interface Plan {
  name?: string
  walls?: readonly string[]
  paint?: string
}

const ABSENT = { present: false } as const
const NORTH = ['north']
const NORTH_AND_SOUTH = ['north', 'south']

function holding(value: unknown) {
  return { present: true, value } as const
}

/** The name stays, the walls are replaced, and the paint is new. */
const DRAW_AND_PAINT: DocumentPatch = [
  { key: 'walls', before: holding(NORTH), after: holding(NORTH_AND_SOUTH) },
  { key: 'paint', before: ABSENT, after: holding('sage') },
]

function byKey(a: SliceChange, b: SliceChange): number {
  return a.key.localeCompare(b.key)
}

describe('restoring a document from a patch', () => {
  it('puts back each value before and deletes a key that was absent', () => {
    const plan: Plan = { name: 'House', walls: NORTH_AND_SOUTH, paint: 'sage' }

    restoreBefore(plan, DRAW_AND_PAINT)

    expect(plan).toEqual({ name: 'House', walls: ['north'] })
    expect(plan.walls).toBe(NORTH)
    expect(Object.hasOwn(plan, 'paint')).toBe(false)
  })

  it('puts in each value after', () => {
    const plan: Plan = { name: 'House', walls: NORTH }

    restoreAfter(plan, DRAW_AND_PAINT)

    expect(plan).toEqual({ name: 'House', walls: ['north', 'south'], paint: 'sage' })
    expect(plan.walls).toBe(NORTH_AND_SOUTH)
  })

  it('deletes a key that the change deleted', () => {
    const plan: Plan = { paint: 'sage' }

    restoreAfter(plan, [{ key: 'paint', before: holding('sage'), after: ABSENT }])

    expect(Object.hasOwn(plan, 'paint')).toBe(false)
  })
})

describe('mergedPatch', () => {
  it('takes the value before from the older patch and the value after from the newer', () => {
    const older: DocumentPatch = [{ key: 'name', before: holding('A'), after: holding('B') }]
    const newer: DocumentPatch = [{ key: 'name', before: holding('B'), after: holding('C') }]

    expect(mergedPatch(older, newer)).toEqual([
      { key: 'name', before: holding('A'), after: holding('C') },
    ])
  })

  it('keeps a key that only one of the patches changed', () => {
    const older: DocumentPatch = [{ key: 'name', before: holding('A'), after: holding('B') }]
    const newer: DocumentPatch = [{ key: 'paint', before: ABSENT, after: holding('sage') }]

    expect([...mergedPatch(older, newer)].sort(byKey)).toEqual([...older, ...newer])
  })

  it('changes neither of the patches', () => {
    const older: DocumentPatch = [{ key: 'name', before: holding('A'), after: holding('B') }]
    const newer: DocumentPatch = [{ key: 'name', before: holding('B'), after: holding('C') }]
    const copies = structuredClone([older, newer])

    mergedPatch(older, newer)

    expect([older, newer]).toEqual(copies)
  })
})

describe('patchBetween', () => {
  it('lists each key whose value is another one, or is in only one of the documents', () => {
    const before: Plan = { name: 'House', walls: NORTH }
    const after: Plan = { walls: NORTH_AND_SOUTH, paint: 'sage' }

    expect([...patchBetween(before, after)].sort(byKey)).toEqual([
      { key: 'name', before: holding('House'), after: ABSENT },
      { key: 'paint', before: ABSENT, after: holding('sage') },
      { key: 'walls', before: holding(NORTH), after: holding(NORTH_AND_SOUTH) },
    ])
  })

  it('leaves out a key that holds the same object and lists one that holds an equal copy', () => {
    const before: Plan = { walls: NORTH }

    expect(patchBetween(before, { walls: NORTH })).toEqual([])
    expect(patchBetween(before, { walls: [...NORTH] })).toHaveLength(1)
  })
})
