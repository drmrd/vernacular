import type { Point } from '../model/types'
import { polygonCentroid } from '../geometry/polygon'
import { pointInRegion, type PlanRegion } from '../geometry/region-difference'
import { largestRegionInteriorPoint, regionsOutsideRings } from '../geometry/regions-outside-rings'
import { clearHolesOf } from '../topology/room-holes'
import type { RoomSceneNode } from './scene-graph'

/** The pieces of floor inside the wall faces, outside voids and what cuts the room. */
export function roomFloor(room: RoomSceneNode): readonly PlanRegion[] {
  return room.cut?.clear ?? regionsOutsideRings(room.clearPolygon, clearHolesOf(room))
}

/** A point inside the largest piece of the room's floor. Undefined for a room with no floor left. */
export function roomInteriorPoint(room: RoomSceneNode): Point | undefined {
  return largestRegionInteriorPoint(roomFloor(room))
}

/**
 * Where the room's label sits: the centroid of its centerline polygon when that point is on the
 * floor, and otherwise a point inside the largest piece of the floor. A room with no floor left
 * keeps the centroid.
 */
export function roomLabelAnchor(room: RoomSceneNode): Point {
  const centroid = polygonCentroid(room.polygon)
  if (roomFloor(room).some((region) => pointInRegion(centroid, region))) return centroid
  return roomInteriorPoint(room) ?? centroid
}
