import { roomElementOf, type Room } from '../topology/rooms'
import type { FloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { FloorFields } from './floor-fields'
import {
  outerWallFacesOf,
  sharedSidesOf,
  sidesOverCeilingOf,
  type CeilingArea,
} from './room-outline-stretches'
import type { RoomSceneNode } from './scene-graph'

/**
 * Both sets of void rings of a room that goes around another. A plain room gets neither field, so
 * its projection stays identical under `exactOptionalPropertyTypes`.
 */
function voidRingsOf({ holes, clearHoles }: Room): Pick<RoomSceneNode, 'holes' | 'clearHoles'> {
  return {
    ...(holes !== undefined && { holes }),
    ...(clearHoles !== undefined && { clearHoles }),
  }
}

export function roomNodesFromPlanGeometry(
  floor: FloorFields<'id' | 'defaultCeilingHeight'>,
  geometry: FloorPlanGeometry,
  floorStructureDepth?: number,
): RoomSceneNode[] {
  return geometry.rooms.map((room) => {
    const sharedSides = sharedSidesOf(room, geometry.rooms)
    const outerWallFaces = floorStructureDepth === undefined ? [] : outerWallFacesOf(room)
    return {
      // room.id already carries the `room:` namespace prefix from the topology
      // layer (see core/topology/rooms.ts), so it is used directly here rather
      // than re-prefixed, unlike the locally namespaced floor and wall node ids.
      id: room.id,
      kind: 'room',
      element: roomElementOf(room.id),
      floorId: floor.id,
      polygon: room.polygon,
      clearPolygon: room.clearPolygon,
      outerPolygon: room.outerPolygon,
      area: room.area,
      ceilingHeight: room.ceilingHeight ?? floor.defaultCeilingHeight,
      ...(floorStructureDepth !== undefined && { slabThickness: floorStructureDepth }),
      // Omit the optional name when absent under exactOptionalPropertyTypes.
      ...(room.name !== undefined && { name: room.name }),
      ...(room.recordId !== undefined && { recordId: room.recordId }),
      ...(room.openToSky === true && { openToSky: true }),
      ...voidRingsOf(room),
      ...(sharedSides.length > 0 && { sharedSides }),
      ...(outerWallFaces.length > 0 && { outerWallFaces }),
    }
  })
}

/** The room node with its sides that lie over a ceiling of the `roomsBelow`, or as it is if none do. */
export function withSidesOverCeiling(
  room: RoomSceneNode,
  roomsBelow: readonly CeilingArea[],
): RoomSceneNode {
  const sidesOverCeiling = sidesOverCeilingOf(room.outerPolygon ?? room.clearPolygon, roomsBelow)
  return sidesOverCeiling.length === 0 ? room : { ...room, sidesOverCeiling }
}
