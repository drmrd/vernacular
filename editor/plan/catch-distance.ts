import type { Viewport } from './viewport'

/** How far from an element, in screen pixels, a pointer still catches it. */
export const CATCH_DISTANCE_PX = 12

/** The catch distance of a pointer in millimeters at the viewport's zoom. */
export function catchDistanceMm(viewport: Pick<Viewport, 'scale'>): number {
  return CATCH_DISTANCE_PX / viewport.scale
}
