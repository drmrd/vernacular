import type { ElementEditFields } from '../elements/element-edit'
import { mapFloors, mapIds, withoutIds, withoutUnsetKeys } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import { withoutPaintKeys } from '../model/paint'
import type { Floor, Point, Project } from '../model/types'
import { isPorchPaintKey } from '../paint/porch-paint-keys'

function withoutPorches(floor: Floor, named: ReadonlySet<string>): Floor {
  if (floor.porches === undefined) {
    return floor
  }
  const remaining = withoutIds(floor.porches, named)
  if (remaining === floor.porches) {
    return floor
  }
  if (remaining.length > 0) {
    return { ...floor, porches: remaining }
  }
  return withoutUnsetKeys<Floor>({ ...floor, porches: undefined })
}

/** Removing and moving porches, which each floor stores. */
export const porchEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    const floored = mapFloors(project, (floor) => withoutPorches(floor, named))
    if (floored === project) {
      return project
    }
    const paint = withoutPaintKeys(project.paint, (key) =>
      ids.some((porchId) => isPorchPaintKey(key, porchId)),
    )
    return paint === project.paint ? floored : withoutUnsetKeys<Project>({ ...floored, paint })
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    return mapFloors(project, (floor) => {
      if (floor.porches === undefined) {
        return floor
      }
      const moved = mapIds(floor.porches, named, (porch) => ({
        ...porch,
        outline: porch.outline.map((edge) => ({
          ...edge,
          start: translatePoint(edge.start, delta),
        })),
      }))
      return moved === floor.porches ? floor : { ...floor, porches: moved }
    })
  },
}
