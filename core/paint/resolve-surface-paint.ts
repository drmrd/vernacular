import type { SurfaceRef, SurfaceTreatment } from '../model/paint'
import type { Project } from '../model/types'
import { ownPaintKey, shownSurfaceKey } from './room-finish'

/** The paint a surface shows, its own or the story's, or undefined when it is unpainted. */
export function resolveSurfacePaint(
  project: Project,
  ref: SurfaceRef,
): SurfaceTreatment | undefined {
  return project.paint?.[shownSurfaceKey(project.paint, ref)]
}

/** The paint assigned to the surface itself, or undefined when it has none. */
export function ownSurfacePaint(project: Project, ref: SurfaceRef): SurfaceTreatment | undefined {
  const ownKey = ownPaintKey(ref)
  return ownKey === undefined ? undefined : project.paint?.[ownKey]
}
