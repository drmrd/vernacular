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

/**
 * Where the room's label sits: the centroid of its centerline polygon. When a stack cuts the room
 * and that point is not on the floor that is left (under the cut, in a void, or outside a concave
 * outline), a point inside the largest piece of that floor. A room the stack covers whole keeps
 * the centroid.
 */
export function roomLabelAnchor(room: RoomSceneNode): Point {
  const centroid = polygonCentroid(room.polygon)
  if (room.cut === undefined) return centroid
  const { clear } = room.cut
  if (clear.some((region) => pointInRegion(centroid, region))) return centroid
  const largest = largestRegion(clear)
  return (largest && interiorPoint(largest.outline, largest.holes)) ?? centroid
}
