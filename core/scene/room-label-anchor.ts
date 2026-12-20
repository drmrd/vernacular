import type { Point } from '../model/types'
import { interiorPoint } from '../geometry/interior-point'
import { pointInPolygon, polygonCentroid } from '../geometry/polygon'
import { regionsArea, type PlanRegion } from '../geometry/region-difference'
import type { RoomSceneNode } from './scene-graph'

function regionContains(region: PlanRegion, point: Point): boolean {
  return (
    pointInPolygon(point, region.outline) &&
    !region.holes.some((hole) => pointInPolygon(point, hole))
  )
}

/** The first piece of the largest area, so two equal pieces give the same answer each time. */
function largestRegion(regions: readonly PlanRegion[]): PlanRegion | undefined {
  return regions.reduce<PlanRegion | undefined>(
    (largest, region) =>
      largest === undefined || regionsArea([region]) > regionsArea([largest]) ? region : largest,
    undefined,
  )
}

/**
 * Where the room's label sits: the centroid of its centerline polygon, unless a stack cuts the room
 * and covers that point, then a point inside the largest piece of floor that is left. A room the
 * stack covers whole keeps the centroid.
 */
export function roomLabelAnchor(room: RoomSceneNode): Point {
  const centroid = polygonCentroid(room.polygon)
  const clear = room.cut?.clear ?? []
  if (clear.some((region) => regionContains(region, centroid))) return centroid
  const largest = largestRegion(clear)
  return (largest && interiorPoint(largest.outline, largest.holes)) ?? centroid
}
