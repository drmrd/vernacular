import { describe, expect, it } from 'vitest'
import { SILL_AND_LINTEL_REGISTRY_VERSION, builtinSillsAndLintels, stoneSizesFor } from '../index'
import type { SillOrLintelSizes } from '../index'

const STONE_SILL: SillOrLintelSizes = {
  id: 'stone-sill',
  part: 'sill',
  name: 'Stone sill',
  height: 135,
  projection: 40,
  extension: 50,
}

const STONE_LINTEL: SillOrLintelSizes = {
  id: 'stone-lintel',
  part: 'lintel',
  name: 'Stone lintel',
  height: 203,
  projection: 20,
  extension: 100,
}

describe('the sill and lintel registry', () => {
  it('has exactly a stone sill and a stone lintel at version 1', () => {
    const ids = [STONE_LINTEL.id, STONE_SILL.id]

    expect(Object.keys(builtinSillsAndLintels.entries).sort()).toEqual(ids)
    expect(SILL_AND_LINTEL_REGISTRY_VERSION).toBe(1)
    expect(builtinSillsAndLintels.version).toBe(SILL_AND_LINTEL_REGISTRY_VERSION)
  })

  it.each([STONE_SILL, STONE_LINTEL])('gives the $part the sizes of its stone', (stone) => {
    expect(stoneSizesFor(stone.part)).toEqual(stone)
    expect(builtinSillsAndLintels.entries[stone.id]).toEqual(stone)
  })

  it('gives every stone a height and a projection, and never a negative extension', () => {
    for (const stone of Object.values(builtinSillsAndLintels.entries)) {
      expect(stone.height).toBeGreaterThan(0)
      expect(stone.projection).toBeGreaterThan(0)
      expect(stone.extension).toBeGreaterThanOrEqual(0)
    }
  })
})
