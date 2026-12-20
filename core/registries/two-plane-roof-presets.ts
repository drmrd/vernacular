import type { RoofProfile } from '../model/roof'
import type { PeriodId } from '../model/types'
import { createRegistry, getEntry, type Registry, type RegistryEntry } from './registry'

/** The starting pitch (rise over run) below the break and the profile of a two-plane roof. */
export interface TwoPlaneRoofPreset {
  pitch: number
  profile: RoofProfile
}

/** A period's starting values for each two-plane shape. */
export interface TwoPlaneRoofPresets extends RegistryEntry {
  mansard: TwoPlaneRoofPreset
  gambrel: TwoPlaneRoofPreset
}

export const TWO_PLANE_ROOF_PRESET_REGISTRY_VERSION = 1

function preset(pitch: number, height: number, pitchAbove: number): TwoPlaneRoofPreset {
  return { pitch, profile: { breaks: [{ height, pitchAbove }] } }
}

const EARLY_PERIOD_PRESETS = { mansard: preset(2.5, 2100, 0.33), gambrel: preset(1.5, 1500, 0.6) }
const LATE_PERIOD_PRESETS = { mansard: preset(2, 1800, 0.25), gambrel: preset(1.5, 1800, 0.5) }

const UNKNOWN_PERIOD_PRESETS: TwoPlaneRoofPresets = { id: 'unknown', ...LATE_PERIOD_PRESETS }

/**
 * The starting pitch and profile of a mansard and of a gambrel for each period. The values are
 * first guesses (spec section 7), not claims about history. The Victorian mansard starts with a
 * flat deck: its pitch above is 0.
 * Like the roof presets, the registry is not in `registryVersions`.
 */
export const builtinTwoPlaneRoofPresets: Registry<TwoPlaneRoofPresets> = createRegistry(
  TWO_PLANE_ROOF_PRESET_REGISTRY_VERSION,
  [
    { id: 'colonial', ...EARLY_PERIOD_PRESETS },
    { id: 'early-republic', ...EARLY_PERIOD_PRESETS },
    { id: 'antebellum', ...EARLY_PERIOD_PRESETS },
    { id: 'victorian', mansard: preset(3, 2400, 0), gambrel: preset(1.75, 2100, 0.5) },
    { id: 'edwardian', mansard: preset(3, 2400, 0.25), gambrel: preset(1.75, 2100, 0.5) },
    { id: 'interwar', mansard: preset(2.5, 2100, 0.33), gambrel: preset(2, 2400, 0.5) },
    { id: 'postwar', ...LATE_PERIOD_PRESETS },
    { id: 'contemporary', ...LATE_PERIOD_PRESETS },
    UNKNOWN_PERIOD_PRESETS,
  ],
)

/** The starting pitch and profile for a period and shape; an unknown id takes the `unknown` entry. */
export function twoPlaneRoofPresetFor(
  period: PeriodId,
  shape: 'mansard' | 'gambrel',
): TwoPlaneRoofPreset {
  return (getEntry(builtinTwoPlaneRoofPresets, period) ?? UNKNOWN_PERIOD_PRESETS)[shape]
}
