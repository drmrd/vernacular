import type { PorchRailing, PorchSupports } from '../model/porch'
import type { PeriodId } from '../model/types'
import type { RoofForm } from '../roof/roof-form'
import { createRegistry, getEntry, type Registry, type RegistryEntry } from './registry'

/** The starting deck, supports, railing, and roof of a porch for a period. */
export interface PorchPreset extends RegistryEntry {
  readonly deckDrop: number
  readonly supports?: PorchSupports
  readonly railing?: PorchRailing
  readonly roof?: { readonly form: RoofForm; readonly pitch: number; readonly overhang: number }
}

export const PORCH_PRESET_REGISTRY_VERSION = 1

const DECK_DROP = 50

const UNKNOWN_PERIOD_PRESET: PorchPreset = {
  id: 'unknown',
  deckDrop: DECK_DROP,
  supports: {
    shape: 'square',
    columnWidth: 150,
    maximumSpacing: 2400,
    pierHeight: 0,
    pierWidth: 150,
  },
  roof: { form: 'shed', pitch: 0.2, overhang: 300 },
}

const VICTORIAN_PORCH_PRESET: Omit<PorchPreset, 'id'> = {
  deckDrop: DECK_DROP,
  supports: {
    shape: 'round',
    columnWidth: 150,
    maximumSpacing: 2400,
    pierHeight: 750,
    pierWidth: 400,
  },
  railing: { height: 750 },
  roof: { form: 'hip', pitch: 0.25, overhang: 300 },
}

// First guesses for the owner to check against period sources.
export const builtinPorchPresets: Registry<PorchPreset> = createRegistry(
  PORCH_PRESET_REGISTRY_VERSION,
  [
    { ...UNKNOWN_PERIOD_PRESET, id: 'colonial' },
    { ...UNKNOWN_PERIOD_PRESET, id: 'early-republic' },
    {
      id: 'antebellum',
      deckDrop: DECK_DROP,
      supports: {
        shape: 'square',
        columnWidth: 250,
        maximumSpacing: 3000,
        pierHeight: 0,
        pierWidth: 250,
      },
      roof: { form: 'hip', pitch: 0.2, overhang: 300 },
    },
    { ...VICTORIAN_PORCH_PRESET, id: 'victorian' },
    { ...VICTORIAN_PORCH_PRESET, id: 'edwardian' },
    {
      id: 'interwar',
      deckDrop: DECK_DROP,
      supports: {
        shape: 'square',
        columnWidth: 300,
        maximumSpacing: 3600,
        pierHeight: 900,
        pierWidth: 500,
      },
      roof: { form: 'hip', pitch: 0.33, overhang: 500 },
    },
    { id: 'postwar', deckDrop: DECK_DROP },
    { ...UNKNOWN_PERIOD_PRESET, id: 'contemporary' },
    UNKNOWN_PERIOD_PRESET,
  ],
)

/** The preset of the period, or the `unknown` preset for a period with none. */
export function porchPresetFor(period: PeriodId): PorchPreset {
  return getEntry(builtinPorchPresets, period) ?? UNKNOWN_PERIOD_PRESET
}
