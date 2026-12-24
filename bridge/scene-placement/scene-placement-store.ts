import type { PlacementGhost, Point, SceneAim } from '../../core'

export interface ScenePlacement {
  readonly ghost: PlacementGhost | null
  /** The name of what a click places, for the controls hint. */
  readonly placedName?: string
  /** The aim through the center of the 3D pane, in walk mode with the pointer captured. */
  readonly onAim: (aim: SceneAim) => void
  /** A click in the 3D pane, with the aim through its center. */
  readonly onPlace: (aim: SceneAim) => void
}

export interface ScenePlacementStore {
  get(): ScenePlacement | null
  set(placement: ScenePlacement | null): void
  subscribe(listener: () => void): () => void
  /**
   * The unit plan direction the 3D pane's camera looked along at the last frame with a placement
   * held, or null before any such frame or for a camera that looks straight up or down. It is not
   * cleared when the hold ends, so read it only while a placement is held.
   */
  getViewForward(): Point | null
  setViewForward(forward: Point | null): void
}

export function createScenePlacementStore(): ScenePlacementStore {
  let current: ScenePlacement | null = null
  let viewForward: Point | null = null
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
    getViewForward: () => viewForward,
    setViewForward(forward) {
      viewForward = forward
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
