import { isRoomSurface, surfaceKey, type SurfaceRef, type SurfaceTreatment } from '../model/paint'
import type { Project } from '../model/types'
import { shownSurfaceKey } from './room-finish'

/** The paint a surface shows, its own or the story's, or undefined when it is unpainted. */
export function resolveSurfacePaint(
  project: Project,
  ref: SurfaceRef,
): SurfaceTreatment | undefined {
  return project.paint?.[shownSurfaceKey(project.paint, ref)]
}

/** The paint assigned to the surface itself, or undefined when it has none. */
export function ownSurfacePaint(project: Project, ref: SurfaceRef): SurfaceTreatment | undefined {
  // A room without a record has a key only to compare by, and no stored entry is its own.
  if (isRoomSurface(ref) && ref.roomRecordId === undefined) {
    return undefined
  }
  return project.paint?.[surfaceKey(ref)]
}
