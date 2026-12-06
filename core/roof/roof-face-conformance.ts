import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { KeyedCorner, Labels } from './keyed-region-clip'

function isSubsetOf(part: readonly number[], whole: readonly number[]): boolean {
  return part.every((item) => whole.includes(item))
}

/** Whether every label of the edge's line is in the corner's key, so the corner can lie on it. */
function lineMeetsCorner(line: Labels, corner: Labels): boolean {
  return (
    isSubsetOf(line.planes, corner.planes) && isSubsetOf(line.footprintLines, corner.footprintLines)
  )
}

/**
 * Whether `point` lies strictly between the edge's ends. The caller has already matched the
 * corner's key to the edge's line, and corners whose keys are concurrent lines lie on that line
 * within rounding, so only the position along the edge is left to test.
 */
function liesWithinEdge(point: Point, start: Point, end: Point): boolean {
  const edge = subtract(end, start)
  const length = Math.hypot(edge.x, edge.y)
  const along = dot(subtract(point, start), edge) / length
  return along > 0 && along < length
}

/** The region with `corner` on the edge it lies within, or the region as it is if there is none. */
function withCornerOnItsEdge(region: KeyedCorner[], corner: KeyedCorner): KeyedCorner[] {
  const index = region.findIndex(
    (edgeStart, edgeStartIndex) =>
      lineMeetsCorner(edgeStart.outgoing, corner) &&
      liesWithinEdge(
        corner.point,
        edgeStart.point,
        (region[(edgeStartIndex + 1) % region.length] ?? edgeStart).point,
      ),
  )
  const start = region[index]
  if (!start) return region
  const inserted = { ...corner, outgoing: start.outgoing }
  return [...region.slice(0, index + 1), inserted, ...region.slice(index + 1)]
}

/**
 * Each region with every corner whose key names its plane. The regions are indexed by plane and
 * clipped one by one, so a corner that two regions keep can fall just off the third plane's region
 * that its key names; that region gets the same corner on the edge it lies within.
 */
export function conformedRegions(regions: readonly KeyedCorner[][]): KeyedCorner[][] {
  const cornerByPoint = new Map<Point, KeyedCorner>()
  regions.forEach((region) => region.forEach((corner) => cornerByPoint.set(corner.point, corner)))
  const corners = [...cornerByPoint.values()]
  return regions.map((region, planeIndex) =>
    corners
      .filter((corner) => corner.planes.includes(planeIndex))
      .filter((corner) => !region.some((own) => own.point === corner.point))
      .reduce(withCornerOnItsEdge, region),
  )
}
