import type { ElementEditFields } from '../elements/element-edit'
import { mapFloorLists, mapIds, withoutIds } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import type { Point, Project } from '../model/types'

/** Removing and moving furniture pieces. A move shifts the plan position and keeps everything else. */
export const furnitureEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapFloorLists(project, 'furniture', (furniture) => withoutIds(furniture, named))
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    return mapFloorLists(project, 'furniture', (furniture) =>
      mapIds(furniture, named, (piece) => ({
        ...piece,
        position: translatePoint(piece.position, delta),
      })),
    )
  },
}
