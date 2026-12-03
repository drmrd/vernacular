import type { ScreenPoint } from './viewport'

// How far, in canvas CSS pixels, a press must travel before its release places a corner.
export const WALL_CLICK_THRESHOLD_PX = 4

export function pressBecameDrag(press: ScreenPoint, current: ScreenPoint): boolean {
  return Math.hypot(current.x - press.x, current.y - press.y) >= WALL_CLICK_THRESHOLD_PX
}
