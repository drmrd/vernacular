import type { GutterLiner } from '../model/roof'
import type { PeriodId } from '../model/types'
import { createRegistry, getEntry, type Registry, type RegistryEntry } from './registry'

/** The starting width and depth in millimeters, and the liner, of a period's box gutter. */
export interface BoxGutterPreset extends RegistryEntry {
  width: number
  depth: number
  liner: GutterLiner
}

export const BOX_GUTTER_PRESET_REGISTRY_VERSION = 1

const UNKNOWN_PERIOD_PRESET: BoxGutterPreset = {
  id: 'unknown',
  width: 150,
  depth: 100,
  liner: 'epdm',
}

/**
 * Starting points for the owner to check. The sizes rest on the wooden gutters of F. E. Kidder,
 * "Building Construction and Superintendence, Part II", on a gutter of about 1812 described by
 * Peter Watson, and on Dennis Sansiveri in "Fine Homebuilding" 90. No source gives a liner for each
 * period, so the liners follow the order in which roofing metals came into use. See ADR-0291.
 */
export const builtinBoxGutterPresets: Registry<BoxGutterPreset> = createRegistry(
  BOX_GUTTER_PRESET_REGISTRY_VERSION,
  [
    { id: 'colonial', width: 75, depth: 40, liner: 'lead' },
    { id: 'early-republic', width: 75, depth: 40, liner: 'lead' },
    { id: 'antebellum', width: 150, depth: 100, liner: 'terne' },
    { id: 'victorian', width: 200, depth: 125, liner: 'terne' },
    { id: 'edwardian', width: 200, depth: 125, liner: 'terne' },
    { id: 'interwar', width: 175, depth: 125, liner: 'terne' },
    { id: 'postwar', width: 150, depth: 100, liner: 'epdm' },
    { id: 'contemporary', width: 150, depth: 100, liner: 'epdm' },
    UNKNOWN_PERIOD_PRESET,
  ],
)

/** The starting box gutter for a period; an unknown id takes the `unknown` entry. */
export function boxGutterPresetFor(period: PeriodId): BoxGutterPreset {
  return getEntry(builtinBoxGutterPresets, period) ?? UNKNOWN_PERIOD_PRESET
}
