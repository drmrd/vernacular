import type { ControlsHintMode } from './camera-controls-hint'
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

/** What the controls hint describes: what a click does for a held placement, or the camera mode. */
export function placementHintMode(state: PlacementPointerState): ControlsHintMode {
  if (placementTakesPointer(state)) return 'placing'
  return state.held && state.mode === 'walk' ? 'capturing' : state.mode
}
