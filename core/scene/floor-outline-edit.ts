import type { ElementEditFields } from '../elements/element-edit'
import { mapFloors, mapIds, withoutIds, withoutUnsetKeys } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import { withoutPaintKeys } from '../model/paint'
import type { Floor, Point, Project } from '../model/types'

type FloorOutlineKey = 'roofs' | 'porches'
type Outlined = NonNullable<Floor[FloorOutlineKey]>[number]

/** The floor with `items` stored under `key`, or without the key when `items` is empty. */
function withItems(floor: Floor, key: FloorOutlineKey, items: Outlined[]): Floor {
  // One cast: TypeScript cannot relate a union of item arrays to the generic floor key.
  const stored = { ...floor, [key]: items.length > 0 ? items : undefined } as {
    [K in keyof Floor]: Floor[K] | undefined
  }
  return items.length > 0 ? (stored as Floor) : withoutUnsetKeys<Floor>(stored)
}

function withoutNamed(floor: Floor, key: FloorOutlineKey, named: ReadonlySet<string>): Floor {
  const items: Outlined[] | undefined = floor[key]
  if (items === undefined) {
    return floor
  }
  const remaining = withoutIds(items, named)
  return remaining === items ? floor : withItems(floor, key, remaining)
}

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
): ElementEditFields {
  return {
    remove(project: Project, ids: readonly string[]): Project {
      const named = new Set(ids)
      const floored = mapFloors(project, (floor) => withoutNamed(floor, key, named))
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
