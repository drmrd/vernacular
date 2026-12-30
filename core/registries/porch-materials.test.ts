import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PORCH_MATERIAL_ID,
  PORCH_MATERIAL_REGISTRY_VERSION,
  builtinPorchMaterials,
  porchMaterialFor,
} from '../index'
import type { PorchMaterialEntry } from '../index'

const WOOD: PorchMaterialEntry = {
  id: 'wood',
  name: 'Wood',
  baseTakesTrimFinish: true,
  takesCheekWalls: false,
}
const MASONRY: PorchMaterialEntry = {
  id: 'masonry',
  name: 'Masonry',
  baseTakesTrimFinish: false,
  takesCheekWalls: true,
}
const STONE: PorchMaterialEntry = {
  id: 'stone',
  name: 'Stone',
  baseTakesTrimFinish: false,
  treadSlab: { thickness: 75, nosing: 30 },
  takesCheekWalls: true,
}

describe('the porch material registry', () => {
  it('lists wood, masonry, and then stone, the order in which a choice offers them', () => {
    expect(Object.values(builtinPorchMaterials.entries)).toEqual([WOOD, MASONRY, STONE])
    expect(Object.keys(builtinPorchMaterials.entries)).toEqual(['wood', 'masonry', 'stone'])
  })

  it('is at its first version', () => {
    expect(PORCH_MATERIAL_REGISTRY_VERSION).toBe(1)
    expect(builtinPorchMaterials.version).toBe(PORCH_MATERIAL_REGISTRY_VERSION)
  })

  it('takes wood as the default material', () => {
    expect(DEFAULT_PORCH_MATERIAL_ID).toBe('wood')
  })

  it.each([
    ['wood', true],
    ['masonry', false],
    ['stone', false],
    ['invented-material', true],
  ])('says whether the base of a %s deck takes the trim finish: %s', (stored, takes) => {
    expect(porchMaterialFor(stored).baseTakesTrimFinish).toBe(takes)
  })

  it.each(['wood', 'masonry'])('gives a %s tread no slab of its own', (stored) => {
    expect(porchMaterialFor(stored)).not.toHaveProperty('treadSlab')
  })

  it.each([WOOD, MASONRY, STONE])('names the $id material $name', (entry) => {
    expect(builtinPorchMaterials.entries[entry.id]).toEqual(entry)
  })

  it.each([WOOD, MASONRY, STONE])('resolves the stored id $id to its own entry', (entry) => {
    expect(porchMaterialFor(entry.id)).toEqual(entry)
  })

  it.each([undefined, 'invented-material', '', 'Masonry', 'constructor', '__proto__'])(
    'resolves the stored value %j, which names no material, to wood',
    (stored) => {
      expect(porchMaterialFor(stored)).toEqual(WOOD)
    },
  )
})
