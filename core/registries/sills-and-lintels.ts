import { createRegistry, type Registry, type RegistryEntry } from './registry'

export type SillOrLintelPart = 'sill' | 'lintel'

/** The sizes of a stone sill or lintel, in millimeters. */
export interface SillOrLintelSizes extends RegistryEntry {
  readonly part: SillOrLintelPart
  readonly name: string
  /** The vertical size of the stone. */
  readonly height: number
  /** How far the stone stands out from the outdoor face of the wall. */
  readonly projection: number
  /** How far the stone runs past each jamb. */
  readonly extension: number
}

export const SILL_AND_LINTEL_REGISTRY_VERSION = 1

// Starting values for the owner to check (ADR-0310).
const STONE_OF_PART: Readonly<Record<SillOrLintelPart, SillOrLintelSizes>> = {
  sill: {
    id: 'stone-sill',
    part: 'sill',
    name: 'Stone sill',
    height: 135,
    projection: 40,
    extension: 50,
  },
  lintel: {
    id: 'stone-lintel',
    part: 'lintel',
    name: 'Stone lintel',
    height: 203,
    projection: 20,
    extension: 100,
  },
}

export const builtinSillsAndLintels: Registry<SillOrLintelSizes> = createRegistry(
  SILL_AND_LINTEL_REGISTRY_VERSION,
  Object.values(STONE_OF_PART),
)

/** The built-in stone of a part. */
export function stoneSizesFor(part: SillOrLintelPart): SillOrLintelSizes {
  return STONE_OF_PART[part]
}
