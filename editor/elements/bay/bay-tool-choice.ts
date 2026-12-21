import { useSyncExternalStore } from 'react'
import { bayTypeNamed } from '../../../core'

/** The type and the preset of the next bay the Bay window tool places. */
export interface BayToolChoice {
  readonly type: string
  readonly preset: string
}

const DEFAULT_TYPE_ID = 'canted-bay'

function firstPresetOf(typeId: string): string {
  return bayTypeNamed(typeId).presets[0]?.id ?? ''
}

// The choice holds for the page session and is not saved in the plan file, so it outlives the tool.
const toolChoice = {
  choice: { type: DEFAULT_TYPE_ID, preset: firstPresetOf(DEFAULT_TYPE_ID) } as BayToolChoice,
  listeners: new Set<() => void>(),
}

export function bayToolChoice(): BayToolChoice {
  return toolChoice.choice
}

function choose(choice: BayToolChoice): void {
  toolChoice.choice = choice
  for (const listener of toolChoice.listeners) listener()
}

/** Chooses a type, with its first preset. */
export function chooseBayToolType(type: string): void {
  choose({ type, preset: firstPresetOf(type) })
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
