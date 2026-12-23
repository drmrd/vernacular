import type { ElementEditFields } from '../elements/element-edit'
import {
  mapFloors,
  mapIds,
  mapOptionalFloorLists,
  withoutIds,
  withoutUnsetKeys,
} from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import { withoutPaintKeys } from '../model/paint'
import type { Floor, Point, Project } from '../model/types'

type FloorOutlineKey = 'roofs' | 'porches'
type OutlinedList = NonNullable<Floor[FloorOutlineKey]>
type Outlined = OutlinedList[number]

function translated<Edge extends { start: Point }, Item extends { outline: Edge[] }>(
  item: Item,
  delta: Point,
): Item {
  return {
    ...item,
    outline: item.outline.map((edge) => ({ ...edge, start: translatePoint(edge.start, delta) })),
  }
}

/**
 * Removing and moving the outlined items (roofs or porches) that each floor stores under `key`.
 * Removal also sweeps the paint entries that `isPaintKey` ties to a removed id, and drops a
 * floor's key once its last item is gone.
 */
export function floorOutlineEdit(
  key: FloorOutlineKey,
  isPaintKey: (key: string, id: string) => boolean,
): Required<ElementEditFields> {
  return {
    remove(project: Project, ids: readonly string[]): Project {
      const named = new Set(ids)
      // One cast: TypeScript cannot relate an array of mixed items to a union of item arrays.
      const floored = mapOptionalFloorLists(
        project,
        key,
        (items) => withoutIds<Outlined>(items, named) as OutlinedList,
      )
      if (floored === project) {
        return project
      }
      const paint = withoutPaintKeys(project.paint, (paintKey) =>
        ids.some((id) => isPaintKey(paintKey, id)),
      )
      return paint === project.paint ? floored : withoutUnsetKeys<Project>({ ...floored, paint })
    },
    translate(project: Project, ids: readonly string[], delta: Point): Project {
      const named = new Set(ids)
      return mapFloors(project, (floor) => {
        const items: Outlined[] | undefined = floor[key]
        if (items === undefined) {
          return floor
        }
        const moved = mapIds(items, named, (item) => translated(item, delta))
        return moved === items ? floor : { ...floor, [key]: moved }
      })
    },
  }
}
