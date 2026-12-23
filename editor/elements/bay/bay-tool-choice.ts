import { useSyncExternalStore } from 'react'
import { startingBayPreset } from '../../../core'

/** The type and the preset of the next bay the Bay window tool places. */
export interface BayToolChoice {
  readonly type: string
  readonly preset: string
}

const DEFAULT_TYPE_ID = 'canted-bay'

// The choice holds for the page session and is not saved in the plan file, so it outlives the tool.
const toolChoice = {
  choice: { type: DEFAULT_TYPE_ID, preset: startingBayPreset(DEFAULT_TYPE_ID) } as BayToolChoice,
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
  choose({ type, preset: startingBayPreset(type) })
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
