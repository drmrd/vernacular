import type { PeriodId } from '../model/types'
import { createRegistry, getEntry, type Registry, type RegistryEntry } from './registry'

/** The starting pitch (rise over run) and eave overhang in millimeters for a period's roof. */
export interface RoofPreset extends RegistryEntry {
  pitch: number
  overhang: number
}

export const ROOF_PRESET_REGISTRY_VERSION = 1

const UNKNOWN_PERIOD_PRESET: RoofPreset = { id: 'unknown', pitch: 0.5, overhang: 300 }

// First guesses from spec section 13 for the owner to check against period sources.
export const builtinRoofPresets: Registry<RoofPreset> = createRegistry(
  ROOF_PRESET_REGISTRY_VERSION,
  [
    { id: 'colonial', pitch: 0.75, overhang: 150 },
    { id: 'early-republic', pitch: 0.75, overhang: 150 },
    { id: 'antebellum', pitch: 0.5, overhang: 300 },
    { id: 'victorian', pitch: 0.75, overhang: 400 },
    { id: 'edwardian', pitch: 0.75, overhang: 400 },
    { id: 'interwar', pitch: 0.4, overhang: 600 },
    { id: 'postwar', pitch: 0.33, overhang: 500 },
    { id: 'contemporary', pitch: 0.5, overhang: 300 },
    UNKNOWN_PERIOD_PRESET,
  ],
)

/** The starting pitch and eave overhang for a period; an unknown id takes the `unknown` entry. */
export function roofPresetFor(period: PeriodId): RoofPreset {
  return getEntry(builtinRoofPresets, period) ?? UNKNOWN_PERIOD_PRESET
}
