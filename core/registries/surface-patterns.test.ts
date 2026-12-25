import { describe, expect, it } from 'vitest'
import type { SurfaceRef } from '../model/paint'
import { builtinFloorPatterns } from './floor-patterns'
import { getEntry } from './registry'
import { builtinRoofingPatterns } from './roofing'
import { builtinSurfacePatterns, patternFamilyFor } from './surface-patterns'
import * as core from '../index'

describe('builtinSurfacePatterns', () => {
  it('finds a floor pattern and a roofing pattern by id', () => {
    expect(getEntry(builtinSurfacePatterns, 'plank')).toBe(getEntry(builtinFloorPatterns, 'plank'))
    expect(getEntry(builtinSurfacePatterns, 'slate')).toBe(
      getEntry(builtinRoofingPatterns, 'slate'),
    )
  })

  it('keeps ids unique across families', () => {
    const floorIds = Object.keys(builtinFloorPatterns.entries)
    const roofingIds = Object.keys(builtinRoofingPatterns.entries)
    expect(floorIds.filter((id) => roofingIds.includes(id))).toEqual([])
    expect(Object.keys(builtinSurfacePatterns.entries)).toHaveLength(
      floorIds.length + roofingIds.length,
    )
  })

  it('is exported from the core barrel along with patternFamilyFor', () => {
    expect(core.builtinSurfacePatterns).toBe(builtinSurfacePatterns)
    expect(core.patternFamilyFor).toBe(patternFamilyFor)
  })
})

describe('patternFamilyFor', () => {
  it('maps floors to floor patterns and roof planes to roofing patterns', () => {
    expect(patternFamilyFor('floor')).toBe(builtinFloorPatterns)
    expect(patternFamilyFor('roof-plane')).toBe(builtinRoofingPatterns)
  })

  it('maps the deck of a roof to roofing patterns, as a roof plane', () => {
    expect(patternFamilyFor('roof-deck')).toBe(builtinRoofingPatterns)
  })

  it('maps the floor of one room to floor patterns, as the floor of a story', () => {
    expect(patternFamilyFor('room-floor')).toBe(builtinFloorPatterns)
  })

  const otherKinds: SurfaceRef['kind'][] = [
    'wall-face',
    'ceiling',
    'room-ceiling',
    'gable-wall',
    'roof-trim',
    'roof-gutter',
    'chimney',
    'porch-floor',
    'porch-ceiling',
    'porch-roof',
    'porch-roof-deck',
    'porch-part',
  ]
  it.each(otherKinds)('has no pattern family for %s surfaces', (kind) => {
    expect(patternFamilyFor(kind)).toBeUndefined()
  })
})
