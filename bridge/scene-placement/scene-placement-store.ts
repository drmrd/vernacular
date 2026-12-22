import type { PlacementGhost, SceneAim } from '../../core'

export interface ScenePlacement {
  readonly ghost: PlacementGhost | null
  readonly onAim: (aim: SceneAim) => void
  readonly onLeave: () => void
  /** A click in the 3D pane, with the aim at the click. */
  readonly onPlace: (aim: SceneAim) => void
}

export interface ScenePlacementStore {
  get(): ScenePlacement | null
  set(placement: ScenePlacement | null): void
  subscribe(listener: () => void): () => void
}

export function createScenePlacementStore(): ScenePlacementStore {
  let current: ScenePlacement | null = null
  const listeners = new Set<() => void>()

  return {
    get: () => current,
    set(placement) {
      if (placement === current) {
        return
      }
      current = placement
      for (const listener of listeners) {
        listener()
      }
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
