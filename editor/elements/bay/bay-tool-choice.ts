import { useSyncExternalStore } from 'react'
import { bayTypeNamed, type BayDefaults, type BayPreset } from '../../../core'

/** The type and the preset of the next bay the Bay window tool places. */
export interface BayToolChoice {
  readonly type: string
  readonly preset: string
}

const DEFAULT_TYPE_ID = 'canted-bay'

type ShapeValues = Record<string, unknown>

/** Whether the preset sets every value of the shape of the type to its default. */
function hasTheDefaults({ values }: BayPreset, defaults: BayDefaults): boolean {
  const [preset, shape] = [values as ShapeValues, defaults as unknown as ShapeValues]
  const keys = new Set([...Object.keys(preset), ...Object.keys(shape)])
  keys.delete('glazing')
  return [...keys].every((key) => preset[key] === shape[key])
}

/** The preset that has the defaults of the type, or the first preset when none has them. */
function startingPresetOf(typeId: string): string {
  const { presets, defaults } = bayTypeNamed(typeId)
  return (presets.find((preset) => hasTheDefaults(preset, defaults)) ?? presets[0])?.id ?? ''
}

// The choice holds for the page session and is not saved in the plan file, so it outlives the tool.
const toolChoice = {
  choice: { type: DEFAULT_TYPE_ID, preset: startingPresetOf(DEFAULT_TYPE_ID) } as BayToolChoice,
  listeners: new Set<() => void>(),
}

export function bayToolChoice(): BayToolChoice {
  return toolChoice.choice
}

function choose(choice: BayToolChoice): void {
  toolChoice.choice = choice
  for (const listener of toolChoice.listeners) listener()
}

/** Chooses a type, with the preset that has its defaults. */
export function chooseBayToolType(type: string): void {
  choose({ type, preset: startingPresetOf(type) })
}

export function chooseBayToolPreset(preset: string): void {
  choose({ ...toolChoice.choice, preset })
}

function subscribe(listener: () => void): () => void {
  toolChoice.listeners.add(listener)
  return () => {
    toolChoice.listeners.delete(listener)
  }
}

/** The choice, followed as it changes. */
export function useBayToolChoice(): BayToolChoice {
  return useSyncExternalStore(subscribe, bayToolChoice)
}
