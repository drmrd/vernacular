import type { BayDefaults, BayPreset } from '../registries/bay-types'
import { bayTypeNamed } from './bay-type-named'

type PresetValueKey = keyof BayPreset['values']

function isPresetValueKey(key: string): key is PresetValueKey {
  return key !== 'glazing'
}

/** Whether the preset sets every value of the shape of the type to its default. */
function hasTheDefaults({ values }: BayPreset, defaults: BayDefaults): boolean {
  const keys = [...Object.keys(values), ...Object.keys(defaults)].filter(isPresetValueKey)
  return keys.every((key) => values[key] === defaults[key])
}

/** The id of the preset that has the defaults of the type, or of the first preset when none has. */
export function startingBayPreset(typeId: string): string {
  const { presets, defaults } = bayTypeNamed(typeId)
  return (presets.find((preset) => hasTheDefaults(preset, defaults)) ?? presets[0])?.id ?? ''
}
