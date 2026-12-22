import type { NavMode } from './scene-nav-toolbar'

/** True only while a placement is held and the camera mode is walk (ruling 7). */
export function placementTakesPointer(state: {
  readonly held: boolean
  readonly mode: NavMode
}): boolean {
  return state.held && state.mode === 'walk'
}
