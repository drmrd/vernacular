import type { NavMode } from './scene-nav-toolbar'

interface PlacementPointerState {
  readonly held: boolean
  readonly mode: NavMode
  /** Whether the 3D pane holds the pointer lock. */
  readonly locked: boolean
}

/** True only while a placement is held in walk mode and the 3D pane has the pointer captured. */
export function placementTakesPointer({ held, mode, locked }: PlacementPointerState): boolean {
  return held && mode === 'walk' && locked
}
