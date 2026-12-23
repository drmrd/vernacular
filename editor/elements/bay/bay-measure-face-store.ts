import { useSyncExternalStore } from 'react'
import type { BayFace } from '../../../core'

// The choice holds for the page session and is not saved in the plan file. It lives outside React
// because the spoken size of a bay is plain code with no context to read.
const faceChoice = { face: 'outer' as BayFace, listeners: new Set<() => void>() }

/** The face that the size fields and the spoken size of every bay read. */
export function bayMeasureFace(): BayFace {
  return faceChoice.face
}

export function chooseBayMeasureFace(face: BayFace): void {
  faceChoice.face = face
  for (const listener of faceChoice.listeners) listener()
}

function subscribe(listener: () => void): () => void {
  faceChoice.listeners.add(listener)
  return () => {
    faceChoice.listeners.delete(listener)
  }
}

/** The chosen face, followed as it changes. */
export function useBayMeasureFace(): BayFace {
  return useSyncExternalStore(subscribe, bayMeasureFace)
}
