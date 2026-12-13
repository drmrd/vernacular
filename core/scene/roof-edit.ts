import type { ElementEditFields } from '../elements/element-edit'
import { mapFloors, mapIds, withoutIds, withoutUnsetKeys } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import { withoutPaintKeys } from '../model/paint'
import type { Floor, Point, Project } from '../model/types'
import { isRoofPaintKey } from '../paint/roof-paint-keys'

function withoutRoofs(floor: Floor, named: ReadonlySet<string>): Floor {
  if (floor.roofs === undefined) {
    return floor
  }
  const remaining = withoutIds(floor.roofs, named)
  if (remaining === floor.roofs) {
    return floor
  }
  if (remaining.length > 0) {
    return { ...floor, roofs: remaining }
  }
  return withoutUnsetKeys<Floor>({ ...floor, roofs: undefined })
}

/** Removing and moving roofs, which each floor stores. */
export const roofEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    const floored = mapFloors(project, (floor) => withoutRoofs(floor, named))
    if (floored === project) {
      return project
    }
    const paint = withoutPaintKeys(project.paint, (key) =>
      ids.some((roofId) => isRoofPaintKey(key, roofId)),
    )
    return paint === project.paint ? floored : withoutUnsetKeys<Project>({ ...floored, paint })
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    return mapFloors(project, (floor) => {
      if (floor.roofs === undefined) {
        return floor
      }
      const moved = mapIds(floor.roofs, named, (roof) => ({
        ...roof,
        outline: roof.outline.map((edge) => ({
          ...edge,
          start: translatePoint(edge.start, delta),
        })),
      }))
      return moved === floor.roofs ? floor : { ...floor, roofs: moved }
    })
  },
}
