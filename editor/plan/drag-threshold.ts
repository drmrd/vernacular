import type { ScreenPoint } from './viewport'

// How far, in canvas CSS pixels, a mouse press must travel before it is a drag and not a click.
export const MOUSE_DRAG_THRESHOLD_PX = 4

// A fingertip or pen wobbles more than a mouse, so 'touch' and 'pen' get a larger threshold;
// any other pointer type uses the mouse threshold.
export const TOUCH_DRAG_THRESHOLD_PX = 10

const TOUCH_LIKE_POINTER_TYPES: readonly string[] = ['touch', 'pen']

export function pressBecameDrag(
  press: ScreenPoint,
  current: ScreenPoint,
  pointerType: string,
): boolean {
  const threshold = TOUCH_LIKE_POINTER_TYPES.includes(pointerType)
    ? TOUCH_DRAG_THRESHOLD_PX
    : MOUSE_DRAG_THRESHOLD_PX
  return Math.hypot(current.x - press.x, current.y - press.y) >= threshold
}
