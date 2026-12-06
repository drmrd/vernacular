import type { PeriodId } from '../model/types'
import { createRegistry, getEntry, type Registry, type RegistryEntry } from './registry'

/** The starting pitch (rise over run) and eave overhang in millimeters for a period's roof. */
export interface RoofPreset extends RegistryEntry {
  pitch: number
  overhang: number
}

export const ROOF_PRESET_REGISTRY_VERSION = 1

const FALLBACK_PERIOD_ID = 'unknown'

const OVERHANG_NARROW = 150
const OVERHANG_MODERATE = 300
const OVERHANG_DEEP = 400
const OVERHANG_POSTWAR = 500
const OVERHANG_INTERWAR = 600

const PITCH_STEEP = 0.75
const PITCH_MEDIUM = 0.5
const PITCH_INTERWAR = 0.4
const PITCH_LOW = 0.33

const roofPreset = (id: string, pitch: number, overhang: number): RoofPreset => ({
  id,
  pitch,
  overhang,
})

export const builtinRoofPresets: Registry<RoofPreset> = createRegistry(
  ROOF_PRESET_REGISTRY_VERSION,
  [
    roofPreset('colonial', PITCH_STEEP, OVERHANG_NARROW),
    roofPreset('early-republic', PITCH_STEEP, OVERHANG_NARROW),
    roofPreset('antebellum', PITCH_MEDIUM, OVERHANG_MODERATE),
    roofPreset('victorian', PITCH_STEEP, OVERHANG_DEEP),
    roofPreset('edwardian', PITCH_STEEP, OVERHANG_DEEP),
    roofPreset('interwar', PITCH_INTERWAR, OVERHANG_INTERWAR),
    roofPreset('postwar', PITCH_LOW, OVERHANG_POSTWAR),
    roofPreset('contemporary', PITCH_MEDIUM, OVERHANG_MODERATE),
    roofPreset(FALLBACK_PERIOD_ID, PITCH_MEDIUM, OVERHANG_MODERATE),
  ],
)

/** The starting pitch and eave overhang for a period; an unknown id takes the `unknown` entry. */
export function roofPresetFor(period: PeriodId): RoofPreset {
  return (
    getEntry(builtinRoofPresets, period) ??
    (getEntry(builtinRoofPresets, FALLBACK_PERIOD_ID) as RoofPreset)
  )
}
