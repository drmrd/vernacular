import { clipConvexPolygon, type HalfPlane } from '../geometry/convex-clip'
import { distance } from '../geometry/point'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { dot, leftPerp, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import {
  type EavePlane,
  eavePlaneHeightAt,
  eavePlanes,
  type RoofBody,
  type RoofPoint,
  roofFootprint,
} from './roof-body'

export interface RoofFace {
  roofId: string
  edgeId: string
  corners: RoofPoint[]
}

const MINIMUM_CORNERS = 3

/** The plan points where `plane` is at most as high as `other`. */
function halfPlaneBelow(plane: EavePlane, other: EavePlane): HalfPlane {
  return {
    normal: subtract(other.inward, plane.inward),
    offset: dot(other.origin, other.inward) - dot(plane.origin, plane.inward),
  }
}

/** The part of the footprint where `plane` is the lowest of `planes`. */
function lowestRegion(planes: EavePlane[], plane: EavePlane, footprint: Point[]): Point[] {
  return planes
    .filter((other) => other !== plane)
    .reduce((clipped, other) => clipConvexPolygon(clipped, halfPlaneBelow(plane, other)), footprint)
}

/**
 * For each corner, the first one met of its group. A group joins every corner within the length
 * tolerance of any corner already in it, so two corners a little more than the tolerance apart
 * still share one corner when a third lies near both.
 */
function sharedCornerByCorner(polygons: Point[][]): Map<Point, Point> {
  const corners = polygons.flat()
  const parent = corners.map((_, index) => index)
  const root = (index: number): number => {
    const above = parent[index] ?? index
    return above === index ? index : root(above)
  }
  const joinGroups = (first: number, second: number): void => {
    parent[Math.max(first, second)] = Math.min(first, second)
  }
  corners.forEach((corner, index) => {
    corners.slice(0, index).forEach((earlier, earlierIndex) => {
      if (!pointsCoincide(earlier, corner)) return
      joinGroups(root(earlierIndex), root(index))
    })
  })
  return new Map(corners.map((corner, index) => [corner, corners[root(index)] ?? corner]))
}

/** One corner for each group of corners within the length tolerance, the first one met. */
function sharedCorners(polygons: Point[][]): Point[] {
  return [...new Set(sharedCornerByCorner(polygons).values())]
}

function cornerAt(polygon: Point[], index: number): Point {
  const count = polygon.length
  // The origin only satisfies the type checker: callers never pass an empty polygon.
  return polygon[(index + count) % count] ?? { x: 0, y: 0 }
}

/** How far a corner stands out past the chord between its neighbors; negative for a reflex corner. */
function cornerBulge(polygon: Point[], index: number): number {
  const previous = cornerAt(polygon, index - 1)
  const chord = subtract(cornerAt(polygon, index + 1), previous)
  const offset = dot(subtract(cornerAt(polygon, index), previous), leftPerp(chord))
  return -offset / Math.hypot(chord.x, chord.y)
}

/**
 * The polygon without its corners that bulge by no more than the length tolerance, flattest first.
 * A reflex corner has a negative bulge, so it goes too, however deep.
 */
function withoutFlatOrReflexCorners(polygon: Point[]): Point[] {
  const bulges = polygon.map((_, index) => cornerBulge(polygon, index))
  const smallestBulge = Math.min(...bulges)
  if (polygon.length < MINIMUM_CORNERS || !(smallestBulge <= LENGTH_TOLERANCE_MM)) return polygon
  const flattest = bulges.indexOf(smallestBulge)
  return withoutFlatOrReflexCorners(polygon.filter((_, index) => index !== flattest))
}

/**
 * The polygon on the shared corners, with no repeated, flat, or reflex corner; empty if fewer than
 * three corners are left.
 */
function cleanedPolygon(polygon: Point[], shared: Map<Point, Point>): Point[] {
  const snapped = polygon.map((corner) => shared.get(corner) ?? corner)
  const distinct = snapped.filter((corner, index) => corner !== cornerAt(snapped, index + 1))
  const cleaned = withoutFlatOrReflexCorners(distinct)
  return cleaned.length < MINIMUM_CORNERS ? [] : cleaned
}

/** The corners of other polygons that lie inside the edge from `start` to `end`, in order along it. */
function cornersInsideEdge(corners: Point[], start: Point, end: Point): Point[] {
  const direction = subtract(end, start)
  const along = (corner: Point): number => dot(subtract(corner, start), direction)
  return corners
    .filter(
      (corner) =>
        pointOnSegment(corner, start, end, LENGTH_TOLERANCE_MM) &&
        !pointsCoincide(corner, start) &&
        !pointsCoincide(corner, end),
    )
    .sort((first, second) => along(first) - along(second))
}

/** The polygon with every corner of `corners` that lies on one of its edges added as a corner. */
function withCornersOnEdges(polygon: Point[], corners: Point[]): Point[] {
  return polygon.flatMap((corner, index) => [
    corner,
    ...cornersInsideEdge(corners, corner, cornerAt(polygon, index + 1)),
  ])
}

/**
 * The corners that bulge by more than the length tolerance in at least one polygon. Any other
 * corner is a clip artifact: flat or reflex in every polygon that has it.
 */
function standingCorners(polygons: Point[][]): Set<Point> {
  return new Set(
    polygons.flatMap((polygon) =>
      polygon.filter((_, index) => cornerBulge(polygon, index) > LENGTH_TOLERANCE_MM),
    ),
  )
}

interface CornerMerge {
  from: Point
  to: Point
}

function liesOnBothEdgesAt(polygon: Point[], index: number, point: Point): boolean {
  const corner = cornerAt(polygon, index)
  return (
    pointOnSegment(point, cornerAt(polygon, index - 1), corner, LENGTH_TOLERANCE_MM) &&
    pointOnSegment(point, corner, cornerAt(polygon, index + 1), LENGTH_TOLERANCE_MM)
  )
}

/**
 * A corner within the length tolerance of both edges at a corner of a region, to merge into that
 * corner. Near-parallel clip lines meet at a shallow angle, so one corner can come out of the clips
 * as copies set further apart than the length tolerance.
 */
function cornerMerge(regions: Point[][]): CornerMerge | undefined {
  const corners = sharedCorners(regions)
  for (const region of regions) {
    for (const [index, to] of region.entries()) {
      const from = corners.find((other) => other !== to && liesOnBothEdgesAt(region, index, other))
      if (from) return { from, to }
    }
  }
  return undefined
}

const SHARED_CORNER_REACH_IN_TOLERANCES = 20

/**
 * How far apart two corners may be and still become one. Clip lines that meet at a shallow angle
 * can leave copies of one roof corner several length tolerances apart, where neither copy lies on
 * both edges at the other, and near-parallel eave planes can meet in a crease that short.
 */
const SHARED_CORNER_REACH_MM = SHARED_CORNER_REACH_IN_TOLERANCES * LENGTH_TOLERANCE_MM

/** How many footprint edges the corner lies on: two at a footprint corner, none inside. */
function footprintEdgeCount(footprint: Point[], corner: Point): number {
  return footprint.filter((start, index) =>
    pointOnSegment(corner, start, cornerAt(footprint, index + 1), LENGTH_TOLERANCE_MM),
  ).length
}

/**
 * Two corners within the shared corner reach, to merge into the one on more footprint edges, so
 * the footprint outline stays where it is.
 */
function nearbyCornerMerge(regions: Point[][], footprint: Point[]): CornerMerge | undefined {
  const corners = sharedCorners(regions)
  for (const [index, first] of corners.entries()) {
    const second = corners
      .slice(index + 1)
      .find((other) => distance(first, other) <= SHARED_CORNER_REACH_MM)
    if (!second) continue
    return footprintEdgeCount(footprint, second) > footprintEdgeCount(footprint, first)
      ? { from: first, to: second }
      : { from: second, to: first }
  }
  return undefined
}

function regionsWithMerge(regions: Point[][], merge: CornerMerge): Point[][] {
  return regions.map((region) =>
    region.map((corner) => (corner === merge.from ? merge.to : corner)),
  )
}

/**
 * The regions with corners shared among neighbors: corners within the length tolerance merge, a
 * corner of one region on an edge of another becomes a corner of both, and a region left with
 * fewer than three corners is empty. Once that settles, corners within the shared corner reach
 * merge too, one pair a pass. Sharing relies on object identity (`===`, `Set<Point>`), so
 * every step reuses existing corner objects. The recursion ends because each pass either returns or
 * removes at least one distinct corner object.
 */
function regionsOnSharedCorners(regions: Point[][], footprint: Point[]): Point[][] {
  const shared = sharedCornerByCorner(regions)
  const cleaned = regions.map((region) => cleanedPolygon(region, shared))
  const merge = cornerMerge(cleaned)
  if (merge) return regionsOnSharedCorners(regionsWithMerge(cleaned, merge), footprint)
  const corners = sharedCorners(cleaned)
  const joined = cleaned.map((region) => withCornersOnEdges(region, corners))
  const kept = standingCorners(joined)
  if (kept.size < corners.length) {
    const standing = joined.map((region) => region.filter((corner) => kept.has(corner)))
    return regionsOnSharedCorners(standing, footprint)
  }
  const nearby = nearbyCornerMerge(joined, footprint)
  if (!nearby) return joined
  return regionsOnSharedCorners(regionsWithMerge(joined, nearby), footprint)
}

/** One face for each eave edge, in outline order, counterclockwise; an empty face is left out. */
export function roofFaces(body: RoofBody): RoofFace[] {
  const planes = eavePlanes(body.roof)
  const footprint = roofFootprint(body.roof)
  const regions = regionsOnSharedCorners(
    planes.map((plane) => lowestRegion(planes, plane, footprint)),
    footprint,
  )
  // The lowest plane, not the face's own: a merged corner can sit a hair off the crease, and every
  // face that shares it must give it one height.
  return planes.flatMap((plane, index) => {
    const region = regions[index] ?? []
    if (region.length === 0) return []
    const corners = region.map((point) => ({
      ...point,
      height: Math.min(...planes.map((other) => eavePlaneHeightAt(body, other, point))),
    }))
    return [{ roofId: body.roof.id, edgeId: plane.edgeId, corners }]
  })
}
