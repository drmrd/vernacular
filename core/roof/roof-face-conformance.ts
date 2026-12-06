import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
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

/** Whether `point` lies strictly between the edge's ends, within the length tolerance of it. */
function liesWithinEdge(point: Point, start: Point, end: Point): boolean {
  const edge = subtract(end, start)
  const offset = subtract(point, start)
  const length = Math.hypot(edge.x, edge.y)
  const along = dot(offset, edge) / length
  const across = Math.abs(offset.x * edge.y - offset.y * edge.x) / length
  return along > 0 && along < length && across <= LENGTH_TOLERANCE_MM
}

/** The region with `corner` on the edge it lies within, or the region as it is if there is none. */
function withCornerOnItsEdge(region: KeyedCorner[], corner: KeyedCorner): KeyedCorner[] {
  const index = region.findIndex(
    (start, startIndex) =>
      lineMeetsCorner(start.outgoing, corner) &&
      liesWithinEdge(
        corner.point,
        start.point,
        (region[(startIndex + 1) % region.length] ?? start).point,
      ),
  )
  const start = region[index]
  if (!start) return region
  const split = { ...corner, outgoing: start.outgoing }
  return [...region.slice(0, index + 1), split, ...region.slice(index + 1)]
}

/**
 * Each region with every corner whose key names its plane. The regions are clipped one by one, so
 * a corner that two regions keep can fall just off the third plane's region that its key names;
 * that region gets the same corner on the edge it lies within.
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
