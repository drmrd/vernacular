import { describe, expect, it } from 'vitest'
// Imports through the core barrel on purpose, to pin the public exports.
import {
  builtinRoofingPatterns,
  ROOFING_PATTERN_REGISTRY_VERSION,
  type SurfacePattern,
} from '../index'
import { getEntry } from './registry'

const SEED_IDS = ['wood-shingles', 'slate', 'standing-seam-metal']

function seeded(id: string): SurfacePattern {
  const pattern = getEntry(builtinRoofingPatterns, id)
  if (!pattern) throw new Error(`roofing pattern ${id} is not seeded`)
  return pattern
}

describe('builtin roofing patterns', () => {
  it('seeds wood shingles, slate, and standing-seam metal', () => {
    expect(Object.keys(builtinRoofingPatterns.entries)).toEqual(expect.arrayContaining(SEED_IDS))
    expect(builtinRoofingPatterns.version).toBe(ROOFING_PATTERN_REGISTRY_VERSION)
  })

  it('names each pattern for the author', () => {
    expect(seeded('wood-shingles').name).toBe('Wood shingles')
    expect(seeded('slate').name).toBe('Slate')
    expect(seeded('standing-seam-metal').name).toBe('Standing-seam metal')
  })

  it('gives each pattern a color, no scale field, and a roughness above 0 up to 1', () => {
    for (const id of SEED_IDS) {
      const pattern = seeded(id)
      expect(pattern.colors.length).toBeGreaterThan(0)
      expect(pattern).not.toHaveProperty('scale')
      expect(pattern.roughness).toBeGreaterThan(0)
      expect(pattern.roughness).toBeLessThanOrEqual(1)
    }
  })

  it('gives the courses patterns a second color for the joint lines', () => {
    expect(seeded('wood-shingles').colors.length).toBeGreaterThanOrEqual(2)
    expect(seeded('slate').colors.length).toBeGreaterThanOrEqual(2)
  })

  it('describes each pattern with its repeat motif in millimeters', () => {
    expect(seeded('wood-shingles').motif).toEqual({
      kind: 'courses',
      unitWidth: 150,
      courseHeight: 140,
      stagger: 0.5,
      jointWidth: 6,
    })
    expect(seeded('slate').motif).toEqual({
      kind: 'courses',
      unitWidth: 250,
      courseHeight: 200,
      stagger: 0.5,
      jointWidth: 4,
    })
    expect(seeded('standing-seam-metal').motif).toEqual({
      kind: 'seams',
      seamSpacing: 430,
      seamWidth: 25,
    })
  })

  it('renders metal smoothest and slate harder than wood shingles', () => {
    const metal = seeded('standing-seam-metal').roughness
    const slate = seeded('slate').roughness
    const wood = seeded('wood-shingles').roughness
    expect(metal).toBeLessThan(slate)
    expect(slate).toBeLessThan(wood)
  })
})
