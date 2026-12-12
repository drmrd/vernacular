import { surfaceKey, type SurfaceRef } from '../model/paint'
import type { Project } from '../model/types'

/**
 * The surface whose paint entry a mesh is drawn with: its own when painted, else the fallback
 * when that is painted, else its own. The mesh still carries its own surface for picking.
 */
export function surfaceDrawnAs(
  paint: Project['paint'],
  surface: SurfaceRef,
  fallback?: SurfaceRef,
): SurfaceRef {
  if (paint === undefined || fallback === undefined) return surface
  if (Object.hasOwn(paint, surfaceKey(surface))) return surface
  return Object.hasOwn(paint, surfaceKey(fallback)) ? fallback : surface
}
