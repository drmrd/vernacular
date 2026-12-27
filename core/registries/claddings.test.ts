import { describe, expect, it } from 'vitest'
import { shadowColor } from '../color/operations'
import * as core from '../index'
import {
  builtinCladdingPatterns,
  CLADDING_PATTERN_REGISTRY_VERSION,
  type CladdingPattern,
} from './claddings'

type CladdingDescription = Pick<CladdingPattern, 'id' | 'name' | 'material' | 'motif'>

const CLADDINGS: CladdingDescription[] = [
  { id: 'stucco', name: 'Stucco', material: 'stucco', motif: { kind: 'plain' } },
  {
    id: 'clapboard',
    name: 'Clapboard siding',
    material: 'wood',
    motif: { kind: 'laps', exposure: 114, shadowWidth: 6 },
  },
  {
    id: 'shingle-siding',
    name: 'Shingle siding',
    material: 'wood',
    motif: { kind: 'courses', unitWidth: 150, courseHeight: 140, stagger: 0.5, jointWidth: 6 },
  },
  {
    id: 'board-and-batten',
    name: 'Board and batten',
    material: 'wood',
    motif: { kind: 'battens', spacing: 254, battenWidth: 76, shadowWidth: 6 },
  },
  {
    id: 'coursed-stone',
    name: 'Coursed stone',
    material: 'stone',
    motif: { kind: 'courses', unitWidth: 700, courseHeight: 350, stagger: 0.5, jointWidth: 10 },
  },
]

const entries = (): CladdingPattern[] => Object.values(builtinCladdingPatterns.entries)

/** The claddings above, without the ones listed after them. */
const firstEntries = (): CladdingPattern[] => entries().slice(0, CLADDINGS.length)

describe('builtinCladdingPatterns', () => {
  it('starts with stucco, three wood sidings, and coursed stone, in that order', () => {
    expect(
      firstEntries().map(({ id, name, material, motif }) => ({ id, name, material, motif })),
    ).toEqual(CLADDINGS)
    expect(Object.keys(builtinCladdingPatterns.entries).slice(0, CLADDINGS.length)).toEqual(
      CLADDINGS.map(({ id }) => id),
    )
  })

  it('gives stucco one color and the sidings and stone a second one for their lines', () => {
    expect(firstEntries().map(({ id, colors }) => [id, colors.length])).toEqual(
      CLADDINGS.map(({ id }) => [id, id === 'stucco' ? 1 : 2]),
    )
  })

  it('draws the lines of each wood siding in the shadow of its own color', () => {
    const wood = entries().filter(({ material }) => material === 'wood')

    expect(wood).toHaveLength(3)
    for (const { colors } of wood) {
      expect(colors[1]).toEqual(shadowColor(colors[0]!))
    }
  })

  it('gives every cladding a roughness a material can have', () => {
    expect(entries()).not.toHaveLength(0)
    for (const { roughness } of entries()) {
      expect(roughness).toBeGreaterThanOrEqual(0)
      expect(roughness).toBeLessThanOrEqual(1)
    }
  })

  it('is exported from the core barrel at its first version', () => {
    expect(CLADDING_PATTERN_REGISTRY_VERSION).toBe(1)
    expect(builtinCladdingPatterns.version).toBe(CLADDING_PATTERN_REGISTRY_VERSION)
    expect(core.builtinCladdingPatterns).toBe(builtinCladdingPatterns)
    expect(core.CLADDING_PATTERN_REGISTRY_VERSION).toBe(CLADDING_PATTERN_REGISTRY_VERSION)
  })
})
