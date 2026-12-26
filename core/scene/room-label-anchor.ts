import type { Point } from '../model/types'
import { interiorPoint } from '../geometry/interior-point'
import { polygonCentroid } from '../geometry/polygon'
import { pointInRegion, regionsArea, type PlanRegion } from '../geometry/region-difference'
import type { RoomSceneNode } from './scene-graph'

/** The first piece of the largest area, so two equal pieces give the same answer each time. */
function largestRegion(regions: readonly PlanRegion[]): PlanRegion | undefined {
  return regions.reduce<PlanRegion | undefined>(
    (largest, region) =>
      largest === undefined || regionsArea([region]) > regionsArea([largest]) ? region : largest,
    undefined,
  )
}

/** The pieces of floor inside the wall faces, outside voids and what cuts the room. */
export function roomFloor(room: RoomSceneNode): readonly PlanRegion[] {
  return room.cut?.clear ?? [{ outline: room.clearPolygon, holes: room.holes ?? [] }]
}

/** A point inside the largest piece of the room's floor. Undefined for a room with no floor left. */
export function roomInteriorPoint(room: RoomSceneNode): Point | undefined {
  const largest = largestRegion(roomFloor(room))
  return largest && interiorPoint(largest.outline, largest.holes)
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
