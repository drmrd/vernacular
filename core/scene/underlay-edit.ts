import type { ElementEditFields } from '../elements/element-edit'
import { mapFloorLists, mapIds, withoutIds } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import type { Point, Project } from '../model/types'

/** Removing and moving underlays. A move shifts the placement offset and keeps scale and rotation. */
export const underlayEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapFloorLists(project, 'underlays', (underlays) => withoutIds(underlays, named))
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    return mapFloorLists(project, 'underlays', (underlays) =>
      mapIds(underlays, named, (underlay) => ({
        ...underlay,
        placement: {
          ...underlay.placement,
          offset: translatePoint(underlay.placement.offset, delta),
        },
      })),
    )
  },
}
