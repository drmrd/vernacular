import type { ElementEditFields } from '../elements/element-edit'
import type { Floor, Point, Project } from '../model/types'
import { isRoofPaintKey } from '../paint/roof-paint-keys'
import { requireDistinctRoofFootprint } from '../roof/roof-footprint'
import { floorOutlineEdit } from './floor-outline-edit'

const outlineEdit = floorOutlineEdit('roofs', isRoofPaintKey)

/** Requires that no moved roof stands where one that stayed stands. Roofs that move together may. */
function requireMovedRoofsDistinct({ roofs = [] }: Floor, movedIds: ReadonlySet<string>): void {
  const stayed = roofs.filter((roof) => !movedIds.has(roof.id))
  for (const roof of roofs) {
    if (movedIds.has(roof.id)) requireDistinctRoofFootprint(roof, stayed)
  }
}

/** Removing and moving roofs, which each floor stores. */
export const roofEdit: Required<ElementEditFields> = {
  ...outlineEdit,
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const moved = outlineEdit.translate(project, ids, delta)
    const named = new Set(ids)
    moved.floors.forEach((floor) => requireMovedRoofsDistinct(floor, named))
    return moved
  },
}
