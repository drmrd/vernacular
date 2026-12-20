import type { Bay, BayFacet, BayGlazing } from '../model/bay'
import type { WallSide } from '../model/types'
import { builtinBayTypes, type BayPreset, type BayType } from '../registries/bay-types'
import { getEntry } from '../registries/registry'

export interface NewBayOptions {
  hostWallId: string
  /** Millimeters from the host wall start to the middle of the bay. */
  position: number
  side: WallSide
  /** BayType id. Absent means the canted bay. */
  type?: string
  /** A preset id of the type. Absent means the defaults of the type. */
  preset?: string
  id?: string
}

const DEFAULT_BAY_TYPE_ID = 'canted-bay'
const FACET_COUNT = 3

function bayTypeNamed(id: string): BayType {
  const bayType = getEntry(builtinBayTypes, id)
  if (bayType === undefined) throw new Error(`Bay type "${id}" is not registered`)
  return bayType
}

function presetValues(
  bayType: BayType,
  presetId: string | undefined,
): Partial<BayPreset['values']> {
  if (presetId === undefined) return {}
  const preset = bayType.presets.find((candidate) => candidate.id === presetId)
  if (preset === undefined) {
    throw new Error(`Bay type "${bayType.id}" has no preset "${presetId}"`)
  }
  return preset.values
}

function facetWithDefaultWindow({ type, height, sillHeight }: BayGlazing): BayFacet {
  return { window: { type, height, sillHeight } }
}

/** A bay on a wall, with the values of its type and preset and the default window in each facet. */
export function createBay(options: NewBayOptions): Bay {
  const bayType = bayTypeNamed(options.type ?? DEFAULT_BAY_TYPE_ID)
  const { glazing, ...shape } = bayType.defaults
  return {
    id: options.id ?? globalThis.crypto.randomUUID(),
    type: bayType.id,
    hostWallId: options.hostWallId,
    position: options.position,
    side: options.side,
    ...shape,
    ...presetValues(bayType, options.preset),
    glazing: { ...glazing },
    facets: Array.from({ length: FACET_COUNT }, () => facetWithDefaultWindow(glazing)),
  }
}
