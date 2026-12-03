import type { ScreenPoint } from './viewport'

// How far, in canvas CSS pixels, a press must travel before its release places a corner.
export const WALL_CLICK_THRESHOLD_PX = 4

// A fingertip or pen wobbles more than a mouse, so 'touch' and 'pen' get a larger threshold;
// any other pointer type uses the mouse threshold.
export const WALL_TOUCH_CLICK_THRESHOLD_PX = 10

const TOUCH_LIKE_POINTER_TYPES: readonly string[] = ['touch', 'pen']

export function pressBecameDrag(
  press: ScreenPoint,
  current: ScreenPoint,
  pointerType: string,
): boolean {
  const threshold = TOUCH_LIKE_POINTER_TYPES.includes(pointerType)
    ? WALL_TOUCH_CLICK_THRESHOLD_PX
    : WALL_CLICK_THRESHOLD_PX
  return Math.hypot(current.x - press.x, current.y - press.y) >= threshold
}
