import { describe, expect, it } from 'vitest'
import { exteriorRegionRef } from '../paint/outdoor-face-surfaces'
import type { SurfaceRef } from '../model/paint'
import { builtinCladdingPatterns, builtinMasonryCladdings } from './claddings'
import { builtinFloorPatterns } from './floor-patterns'
import { builtinInteriorWallCoverings } from './interior-wall-coverings'
import { getEntry } from './registry'
import { builtinRoofingPatterns } from './roofing'
import { builtinSurfacePatterns, patternFamilyFor } from './surface-patterns'
import * as core from '../index'

const floorId = 'floor-1'
const roofId = 'roof-1'
const porchId = 'porch-1'
const wallId = 'wall-1'
const room = { floorId, roomId: 'room-1' }
const gable = { kind: 'gable-wall', roofId, edgeId: 'edge-1' } as const

describe('builtinSurfacePatterns', () => {
  it('finds a floor pattern, a roofing pattern, a cladding, and a wall covering by id', () => {
    expect(getEntry(builtinSurfacePatterns, 'plank')).toBe(getEntry(builtinFloorPatterns, 'plank'))
    expect(getEntry(builtinSurfacePatterns, 'slate')).toBe(
      getEntry(builtinRoofingPatterns, 'slate'),
    )
    expect(getEntry(builtinSurfacePatterns, 'clapboard')).toBe(
      getEntry(builtinCladdingPatterns, 'clapboard'),
    )
    expect(getEntry(builtinSurfacePatterns, 'beadboard')).toBe(
      getEntry(builtinInteriorWallCoverings, 'beadboard'),
    )
  })

  it('keeps ids unique across families', () => {
    const families = [
      builtinFloorPatterns,
      builtinRoofingPatterns,
      builtinCladdingPatterns,
      builtinInteriorWallCoverings,
    ]
    const ids = families.flatMap((family) => Object.keys(family.entries))

    expect(new Set(ids).size).toBe(ids.length)
    expect(Object.keys(builtinSurfacePatterns.entries)).toHaveLength(ids.length)
  })

  it('is exported from the core barrel along with patternFamilyFor', () => {
    expect(core.builtinSurfacePatterns).toBe(builtinSurfacePatterns)
    expect(core.patternFamilyFor).toBe(patternFamilyFor)
  })
})

describe('patternFamilyFor', () => {
  it.each<SurfaceRef>([
    { kind: 'floor', floorId },
    { kind: 'room-floor', ...room },
  ])('offers floor patterns for a $kind', (surface) => {
    expect(patternFamilyFor(surface)).toBe(builtinFloorPatterns)
  })

  it.each<SurfaceRef>([
    { kind: 'roof-plane', roofId },
    { kind: 'roof-deck', roofId },
  ])('offers roofing patterns for a $kind', (surface) => {
    expect(patternFamilyFor(surface)).toBe(builtinRoofingPatterns)
  })

  it.each<[string, SurfaceRef]>([
    ['the outdoor face of a wall', exteriorRegionRef(wallId, 'left')],
    ['the outside of a story', { kind: 'story-exterior', floorId }],
    ['the outside of a gable wall', { ...gable, side: 'outside' }],
    ['an area outdoors', { kind: 'finish-region', regionId: 'base', scope: 'story-exterior' }],
  ])('offers claddings for %s', (_, surface) => {
    expect(patternFamilyFor(surface)).toBe(builtinCladdingPatterns)
  })

  it('offers the masonry claddings for a chimney stack', () => {
    const family = patternFamilyFor({ kind: 'chimney', chimneyId: 'chimney-1' })

    expect(family).toBeDefined()
    expect(family).toBe(builtinMasonryCladdings)
  })

  it.each<[string, SurfaceRef]>([
    ['a whole wall side', { kind: 'wall-face', wallId, side: 'left' }],
    ['the walls of a room', { kind: 'room-walls', ...room }],
    ['the walls of a story', { kind: 'story-walls', floorId }],
    ['the inside of a gable wall', { ...gable, side: 'inside' }],
    ['an area of a room', { kind: 'finish-region', regionId: 'dado', scope: 'room' }],
  ])('offers interior wall coverings for %s', (_, surface) => {
    expect(patternFamilyFor(surface)).toBe(builtinInteriorWallCoverings)
  })

  it.each<[string, SurfaceRef]>([
    ['another region of a wall', { kind: 'wall-face', wallId, side: 'left', region: 'wainscot' }],
    ['a ceiling', { kind: 'ceiling', floorId }],
    ['the ceiling of a room', { kind: 'room-ceiling', ...room }],
    ['the trim of a roof', { kind: 'roof-trim', roofId }],
    ['the gutter of a roof', { kind: 'roof-gutter', roofId }],
    ['the floor of a porch', { kind: 'porch-floor', porchId }],
    ['the ceiling of a porch', { kind: 'porch-ceiling', porchId }],
    ['the roof of a porch', { kind: 'porch-roof', porchId }],
    ['the roof deck of a porch', { kind: 'porch-roof-deck', porchId }],
    ['the gutter lining of a porch', { kind: 'porch-gutter', porchId }],
    ['the columns of a porch', { kind: 'porch-part', porchId, part: 'columns' }],
    ['the piers of a porch', { kind: 'porch-part', porchId, part: 'piers' }],
    ['the steps of a porch', { kind: 'porch-part', porchId, part: 'steps' }],
    ['the railing of a porch', { kind: 'porch-part', porchId, part: 'railing' }],
    ['the trim of a porch', { kind: 'porch-part', porchId, part: 'trim' }],
  ])('has no pattern family for %s', (_, surface) => {
    expect(patternFamilyFor(surface)).toBeUndefined()
  })
})
