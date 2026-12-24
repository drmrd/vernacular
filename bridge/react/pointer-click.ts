/** A screen-space point in CSS pixels. */
export interface PointerPoint {
  x: number
  y: number
}

// A drag of more than a few pixels is a camera move, not a selection click.
export const CLICK_TOLERANCE_PX = 6

/**
 * Whether a pointer press and release are close enough to count as a click rather than a
 * drag. A drag (to orbit or pan the camera) moves the pointer well past the tolerance, so
 * it must not register as a click and select whatever sat under the press. Compares the
 * straight-line travel from press to release against the tolerance.
 */
export function isClick(down: PointerPoint, up: PointerPoint, tolerancePx: number): boolean {
  return Math.hypot(up.x - down.x, up.y - down.y) <= tolerancePx
}

/** The normalized device coordinates of a pointer position on an element, y up. */
export function pointerNdc(
  pointer: { clientX: number; clientY: number },
  element: Element,
): PointerPoint {
  const rect = element.getBoundingClientRect()
  return {
    x: ((pointer.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((pointer.clientY - rect.top) / rect.height) * 2 + 1,
  }
}
