import type { ElementEditFields } from '../elements/element-edit'
import { mapIds, withoutIds } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import type { Point, Project } from '../model/types'

/** Removing and moving stairs, which belong to no single floor. */
export const stairEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const remaining = withoutIds(project.stairs, new Set(ids))
    return remaining === project.stairs ? project : { ...project, stairs: remaining }
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const moved = mapIds(project.stairs, new Set(ids), (stair) => ({
      ...stair,
      position: translatePoint(stair.position, delta),
    }))
    return moved === project.stairs ? project : { ...project, stairs: moved }
  },
}
