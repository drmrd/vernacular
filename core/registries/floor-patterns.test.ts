import { describe, expect, it } from 'vitest'
import { motifUnitSize } from '../patterns/pattern-tiling'
import { getEntry } from './registry'
import { FLOOR_PATTERN_REGISTRY_VERSION, builtinFloorPatterns } from './floor-patterns'

const SEED_IDS = ['plank', 'wood-strip', 'tile-grid', 'parquet']

describe('builtin floor patterns', () => {
  it('lists the plank, wood strip, tile-grid, and parquet wearing surfaces in that order', () => {
    expect(Object.keys(builtinFloorPatterns.entries)).toEqual(SEED_IDS)
    expect(builtinFloorPatterns.version).toBe(FLOOR_PATTERN_REGISTRY_VERSION)
  })

  it('gives each pattern a base color and a roughness', () => {
    for (const id of SEED_IDS) {
      const pattern = getEntry(builtinFloorPatterns, id)
      expect(pattern?.colors.length).toBeGreaterThan(0)
      expect(pattern?.roughness).toBeGreaterThan(0)
    }
  })

  it.each([
    ['plank', 150],
    ['wood-strip', 57],
    ['tile-grid', 300],
    ['parquet', 100],
  ])('keeps the %s motif unit size at %i millimeters', (id, unitSize) => {
    const pattern = getEntry(builtinFloorPatterns, id)
    expect(pattern).toBeDefined()
    expect(pattern).not.toHaveProperty('scale')
    expect(motifUnitSize(pattern!.motif)).toBe(unitSize)
  })

  it('names plank as courses of long boards', () => {
    const plank = getEntry(builtinFloorPatterns, 'plank')
    expect(plank?.name).toBe('Wood plank')
    expect(plank?.motif).toMatchObject({ kind: 'courses', courseHeight: 150 })
    const motif = plank?.motif
    if (motif?.kind !== 'courses') throw new Error('plank motif is not courses')
    expect(motif.unitWidth).toBeGreaterThan(motif.courseHeight)
  })

  it('names wood-strip as courses of boards 57 millimeters wide', () => {
    const strip = getEntry(builtinFloorPatterns, 'wood-strip')
    expect(strip?.name).toBe('Wood strip')
    expect(strip?.motif).toEqual({
      kind: 'courses',
      unitWidth: 900,
      courseHeight: 57,
      stagger: 0.5,
      jointWidth: 2,
    })
  })

  it('colors the wood strip apart from the wood plank', () => {
    const strip = getEntry(builtinFloorPatterns, 'wood-strip')
    const plank = getEntry(builtinFloorPatterns, 'plank')
    expect(strip?.colors).toHaveLength(2)
    for (const color of strip?.colors ?? []) {
      expect(plank?.colors).not.toContainEqual(color)
    }
    expect(strip?.roughness).toBeGreaterThan(0)
    expect(strip?.roughness).toBeLessThanOrEqual(1)
  })

  it.each([
    ['plank', { kind: 'courses', unitWidth: 1200, courseHeight: 150, stagger: 0.5, jointWidth: 2 }],
    [
      'tile-grid',
      { kind: 'courses', unitWidth: 300, courseHeight: 300, stagger: 0, jointWidth: 4 },
    ],
    ['parquet', { kind: 'blocks', blockSize: 100, slatsPerBlock: 4, lineWidth: 2 }],
  ])('keeps the whole %s motif that saved floors are drawn with', (id, motif) => {
    expect(getEntry(builtinFloorPatterns, id)?.motif).toEqual(motif)
  })

  it('names tile-grid as square unstaggered courses', () => {
    const tile = getEntry(builtinFloorPatterns, 'tile-grid')
    expect(tile?.name).toBe('Tile grid')
    expect(tile?.motif).toMatchObject({
      kind: 'courses',
      unitWidth: 300,
      courseHeight: 300,
      stagger: 0,
    })
  })

  it('names parquet as 100 millimeter blocks', () => {
    const parquet = getEntry(builtinFloorPatterns, 'parquet')
    expect(parquet?.name).toBe('Parquet')
    expect(parquet?.motif).toMatchObject({ kind: 'blocks', blockSize: 100 })
  })

  it('renders tile harder (lower roughness) than a wood plank', () => {
    const tile = getEntry(builtinFloorPatterns, 'tile-grid')
    const plank = getEntry(builtinFloorPatterns, 'plank')
    expect(tile?.roughness).toBeLessThan(plank?.roughness ?? 0)
  })
})
