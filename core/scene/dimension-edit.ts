import type { ElementEditFields } from '../elements/element-edit'
import { mapFloors, mapIds, withoutIds } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import type { Point, Project } from '../model/types'

/** Removing and moving dimensions. A move shifts both measured points and keeps the offset. */
export const dimensionEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapFloors(project, (floor) => {
      const dimensions = withoutIds(floor.dimensions, named)
      return dimensions === floor.dimensions ? floor : { ...floor, dimensions }
    })
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    return mapFloors(project, (floor) => {
      const dimensions = mapIds(floor.dimensions, named, (dimension) => ({
        ...dimension,
        start: translatePoint(dimension.start, delta),
        end: translatePoint(dimension.end, delta),
      }))
      return dimensions === floor.dimensions ? floor : { ...floor, dimensions }
    })
  },
}
