import { surfaceKey, type SurfaceRef } from '../model/paint'
import type { Project } from '../model/types'

/** The surfaces a mesh can be drawn with, the preferred one first. */
export type SurfaceDrawList = readonly [SurfaceRef, ...SurfaceRef[]]

/**
 * The first surface of the list with a paint entry, or the first of the list when none has one.
 * The mesh still carries its own surface for picking.
 */
export function surfaceDrawnAs(paint: Project['paint'], surfaces: SurfaceDrawList): SurfaceRef {
  const painted = surfaces.find((surface) => Object.hasOwn(paint ?? {}, surfaceKey(surface)))
  return painted ?? surfaces[0]
}
