import { describe, expect, it } from 'vitest'
import { motifUnitSize } from '../patterns/pattern-tiling'
import { getEntry } from './registry'
import { FLOOR_PATTERN_REGISTRY_VERSION, builtinFloorPatterns } from './floor-patterns'

const SEED_IDS = ['plank', 'tile-grid', 'parquet']

describe('builtin floor patterns', () => {
  it('seeds the plank, tile-grid, and parquet wearing surfaces', () => {
    expect(Object.keys(builtinFloorPatterns.entries)).toEqual(expect.arrayContaining(SEED_IDS))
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
