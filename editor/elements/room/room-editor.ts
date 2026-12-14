import { ROOM_KIND_ID, formatArea, polygonCentroid } from '../../../core'
import type { Point, RoomSceneNode } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { RoomInspector } from './room-inspector'

/** A trailing clause naming a room's interior voids, empty when it has none. */
function interiorVoidClause(holes: Point[][] | undefined): string {
  const count = holes?.length ?? 0
  if (count === 0) {
    return ''
  }
  return count === 1 ? ', with an interior void' : `, with ${count} interior voids`
}

export const roomEditor: ElementEditor<RoomSceneNode> = {
  kind: ROOM_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: RoomInspector,
  measure: (room, preferences) =>
    `, ${formatArea(room.area, preferences)}${interiorVoidClause(room.holes)}`,
  anchor: (room) => polygonCentroid(room.polygon),
}
