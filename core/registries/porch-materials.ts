import { createRegistry, getEntry, type Registry, type RegistryEntry } from './registry'

export type PorchMaterialId = 'wood' | 'masonry' | 'stone'

/** The size of the slab of a tread. */
export interface PorchTreadSlabSize {
  /** Millimeters from the top of the slab to its underside. */
  thickness: number
  /** How far the slab reaches past the face of the riser under it, in millimeters. */
  nosing: number
}

/** What a porch deck or a flight of its steps is made of. */
export interface PorchMaterialEntry extends RegistryEntry {
  id: PorchMaterialId
  name: string
  /** Whether the base of a deck of this material, with no finish of its own, takes the trim finish. */
  baseTakesTrimFinish: boolean
  /** The slab of each tread of a flight. Absent: a tread is one block down to the grade. */
  treadSlab?: PorchTreadSlabSize
  /** Whether a flight of this material can have cheek walls. */
  takesCheekWalls: boolean
}

export const PORCH_MATERIAL_REGISTRY_VERSION = 1

export const DEFAULT_PORCH_MATERIAL_ID: PorchMaterialId = 'wood'

const ENTRY_OF_MATERIAL: Readonly<Record<PorchMaterialId, PorchMaterialEntry>> = {
  wood: { id: 'wood', name: 'Wood', baseTakesTrimFinish: true, takesCheekWalls: false },
  masonry: { id: 'masonry', name: 'Masonry', baseTakesTrimFinish: false, takesCheekWalls: true },
  stone: {
    id: 'stone',
    name: 'Stone',
    baseTakesTrimFinish: false,
    treadSlab: { thickness: 75, nosing: 30 },
    takesCheekWalls: true,
  },
}

export const builtinPorchMaterials: Registry<PorchMaterialEntry> = createRegistry(
  PORCH_MATERIAL_REGISTRY_VERSION,
  Object.values(ENTRY_OF_MATERIAL),
)

/** The material of a stored id, or wood for an absent or unknown one. */
export function porchMaterialFor(id: string | undefined): PorchMaterialEntry {
  const stored = getEntry(builtinPorchMaterials, id ?? DEFAULT_PORCH_MATERIAL_ID)
  return stored ?? ENTRY_OF_MATERIAL[DEFAULT_PORCH_MATERIAL_ID]
}
