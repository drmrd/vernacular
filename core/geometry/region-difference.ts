import type { Point } from '../model/types'
import { distance, midpoint, translatePoint } from './point'
import { isDegeneratePolygon, pointInPolygon, polygonArea } from './polygon'
import { nearestPointOnSegment, pointOnSegment, segmentIntersection } from './segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide, snapPointToDerivedGrid } from './tolerance'
import { dot, subtract } from './vector'

/**
 * A plan area with an outline and the holes inside it. Input to `subtractFootprints` may wind
 * either way; the regions it returns have a counterclockwise outline and clockwise holes.
 */
export interface PlanRegion {
  readonly outline: readonly Point[]
  readonly holes: readonly (readonly Point[])[]
}

interface Edge {
  readonly from: Point
  readonly to: Point
}

/** A piece of a split edge, with which of its ends are points the split added. */
interface SplitEdge extends Edge {
  readonly splitFrom: boolean
  readonly splitTo: boolean
}

function ringEdges(ring: readonly Point[]): Edge[] {
  return ring.map((from, index) => ({ from, to: ring[(index + 1) % ring.length] ?? from }))
}

function cornersOn(edge: Edge, cutters: readonly Edge[]): Point[] {
  return cutters
    .map((cutter) => cutter.from)
    .filter((corner) => pointOnSegment(corner, edge.from, edge.to, LENGTH_TOLERANCE_MM))
}

/**
 * The points that split `edge`: the cutter corners on it and the crossings of the cutters, less
 * any that coincide with the edge's ends or with one another, in order from `edge.from`.
 */
function splitPointsAlong(edge: Edge, cutters: readonly Edge[]): Point[] {
  const crossings = cutters
    .map((cutter) => segmentIntersection(edge.from, edge.to, cutter.from, cutter.to))
    .filter((crossing): crossing is Point => crossing !== null)
    .map(snapPointToDerivedGrid)
  return [...cornersOn(edge, cutters), ...crossings]
    .reduce<Point[]>(
      (distinct, point) =>
        distinct.some((kept) => pointsCoincide(kept, point)) ? distinct : [...distinct, point],
      [edge.from, edge.to],
    )
    .slice(2)
    .sort((first, second) => distance(edge.from, first) - distance(edge.from, second))
}

function splitEdges(edges: readonly Edge[], cutters: readonly Edge[]): SplitEdge[] {
  return edges.flatMap((edge) => {
    const corners = [edge.from, ...splitPointsAlong(edge, cutters), edge.to]
    const lastIndex = corners.length - 1
    return corners.slice(1).map((to, index) => ({
      from: corners[index] ?? to,
      to,
      splitFrom: index > 0,
      splitTo: index + 1 < lastIndex,
    }))
  })
}

function sideThrough(point: Point, ring: readonly Point[]): Edge | undefined {
  return ringEdges(ring).find((side) =>
    pointOnSegment(point, side.from, side.to, LENGTH_TOLERANCE_MM),
  )
}

function regionStrictlyContains(region: PlanRegion, point: Point): boolean {
  return (
    pointInPolygon(point, region.outline) &&
    !region.holes.some((hole) => pointInPolygon(point, hole)) &&
    [region.outline, ...region.holes].every((ring) => sideThrough(point, ring) === undefined)
  )
}

/** The side of `ring` that both ends of `edge` lie on, within the length tolerance. */
function sideAlong(edge: Edge, ring: readonly Point[]): Edge | undefined {
  return ringEdges(ring).find(
    (side) =>
      pointOnSegment(edge.from, side.from, side.to, LENGTH_TOLERANCE_MM) &&
      pointOnSegment(edge.to, side.from, side.to, LENGTH_TOLERANCE_MM),
  )
}

/**
 * A region edge that lies along no footprint side stays when it is outside the footprint. One
 * along a footprint side, with both ends on it, stays only when the two run opposite ways, so the
 * region lies on one side and the footprint on the other.
 */
function keepsRegionEdge(edge: Edge, footprint: readonly Point[]): boolean {
  const shared = sideAlong(edge, footprint)
  if (shared === undefined) return !pointInPolygon(midpoint(edge.from, edge.to), footprint)
  return dot(subtract(edge.to, edge.from), subtract(shared.to, shared.from)) < 0
}

/** The ring that starts with `start`, or null when its chain of edges does not close. */
function ringFrom(start: SplitEdge, unused: Set<SplitEdge>): SplitEdge[] | null {
  const ring: SplitEdge[] = []
  let edge: SplitEdge | undefined = start
  while (edge !== undefined) {
    const current: SplitEdge = edge
    unused.delete(current)
    ring.push(current)
    if (pointsCoincide(current.to, start.from)) return ring
    edge = [...unused].find((next) => pointsCoincide(next.from, current.to))
  }
  return null
}

/**
 * The corners of a closed ring of edges, less the straight-through points that either edge got
 * from a split. That covers points the split added and corners of a hole that a footprint merges
 * with, where the footprint side runs on past them. A collinear input corner stays when neither of
 * its edges was split there.
 */
function ringCorners(ring: readonly SplitEdge[]): Point[] {
  return ring
    .filter((edge, index) => {
      const previous = ring[(index + ring.length - 1) % ring.length] ?? edge
      const splitAtCorner = previous.splitTo || edge.splitFrom
      return !(
        splitAtCorner && pointOnSegment(edge.from, previous.from, edge.to, LENGTH_TOLERANCE_MM)
      )
    })
    .map((edge) => edge.from)
}

/** The rings the edges link into, or null when any chain of them does not close. */
function linkedRings(edges: readonly SplitEdge[]): Point[][] | null {
  const unused = new Set(edges)
  const rings: (SplitEdge[] | null)[] = []
  for (const start of edges) {
    if (unused.has(start)) rings.push(ringFrom(start, unused))
  }
  return rings.every((ring) => ring !== null) ? rings.map(ringCorners) : null
}

function regionsFromRings(rings: readonly Point[][]): PlanRegion[] {
  const outlines = rings.filter((ring) => polygonArea(ring) > 0)
  const holes = rings.filter((ring) => polygonArea(ring) < 0)
  return outlines.map((outline) => ({
    outline,
    holes: holes.filter((hole) => hole.every((corner) => pointInPolygon(corner, outline))),
  }))
}

/**
 * The footprint corner on the region where it lies within the length tolerance of it: the region
 * corner it coincides with, or else its foot on the region edge it touches. Undefined when the
 * corner lies farther than the tolerance from the region.
 */
function weldedCorner(corner: Point, regionEdges: readonly Edge[]): Point | undefined {
  const nearCorner = regionEdges.find((edge) => pointsCoincide(edge.from, corner))
  if (nearCorner !== undefined) return nearCorner.from
  const nearEdge = regionEdges.find((edge) =>
    pointOnSegment(corner, edge.from, edge.to, LENGTH_TOLERANCE_MM),
  )
  return nearEdge === undefined
    ? undefined
    : snapPointToDerivedGrid(nearestPointOnSegment(corner, nearEdge.from, nearEdge.to))
}

/**
 * The footprint moved onto the region where it lies within the length tolerance of it. It shifts
 * whole by its largest corner weld, so a stack that stops just short of one face keeps its area
 * and cuts the notch a flush stack cuts, and then each corner welds. A corner the shift carries
 * off the region keeps its own weld, so a side already flush with a face stays on it.
 */
function weldedFootprint(footprint: readonly Point[], regionEdges: readonly Edge[]): Point[] {
  const welds = footprint.map((corner) => weldedCorner(corner, regionEdges))
  const shifts = footprint.map((corner, index) => subtract(welds[index] ?? corner, corner))
  const largest = shifts.reduce((longest, shift) =>
    Math.hypot(shift.x, shift.y) > Math.hypot(longest.x, longest.y) ? shift : longest,
  )
  return footprint.map((corner, index) => {
    const moved = snapPointToDerivedGrid(translatePoint(corner, largest))
    return weldedCorner(moved, regionEdges) ?? welds[index] ?? moved
  })
}

function subtractFootprint(region: PlanRegion, footprint: readonly Point[]): PlanRegion[] {
  const regionEdges = [region.outline, ...region.holes].flatMap(ringEdges)
  const welded = weldedFootprint(footprint, regionEdges)
  const footprintEdges = ringEdges(welded)
  const keptRegionEdges = splitEdges(regionEdges, footprintEdges).filter((edge) =>
    keepsRegionEdge(edge, welded),
  )
  const keptFootprintEdges = splitEdges(footprintEdges, regionEdges)
    .filter((edge) => regionStrictlyContains(region, midpoint(edge.from, edge.to)))
    .map((edge) => ({
      from: edge.to,
      to: edge.from,
      splitFrom: edge.splitTo,
      splitTo: edge.splitFrom,
    }))
  const rings = linkedRings([...keptRegionEdges, ...keptFootprintEdges])
  return rings === null ? [region] : regionsFromRings(rings)
}

/** The ring on the derived grid, wound counterclockwise. */
function snappedCounterclockwise(ring: readonly Point[]): Point[] {
  const snapped = ring.map(snapPointToDerivedGrid)
  return polygonArea(snapped) < 0 ? snapped.reverse() : snapped
}

/**
 * The ring less each corner the boundary runs straight through, unless the input region had it.
 * A corner one footprint leaves on a straight run stays off the outline after later footprints.
 */
function withoutAddedStraightCorners(
  ring: readonly Point[],
  inputCorners: readonly Point[],
): Point[] {
  return ring.filter((corner, index) => {
    const previous = ring[(index + ring.length - 1) % ring.length] ?? corner
    const next = ring[(index + 1) % ring.length] ?? corner
    return (
      inputCorners.some((inputCorner) => pointsCoincide(inputCorner, corner)) ||
      !pointOnSegment(corner, previous, next, LENGTH_TOLERANCE_MM)
    )
  })
}

/**
 * The pieces of `region` left after each convex footprint is taken out of it. Region and
 * footprints may wind either way; each piece has a counterclockwise outline and clockwise holes.
 * A footprint inside the region becomes a hole, one across the outline notches it, and one that
 * misses the region leaves it whole. A footprint that divides the region leaves several pieces.
 */
export function subtractFootprints(
  region: PlanRegion,
  footprints: readonly (readonly Point[])[],
): PlanRegion[] {
  const oriented: PlanRegion = {
    outline: snappedCounterclockwise(region.outline),
    holes: region.holes.map((hole) => snappedCounterclockwise(hole).reverse()),
  }
  const inputCorners = [oriented.outline, ...oriented.holes].flat()
  return footprints
    .filter((footprint) => !isDegeneratePolygon(footprint))
    .reduce<PlanRegion[]>(
      (pieces, footprint) =>
        pieces.flatMap((piece) => subtractFootprint(piece, snappedCounterclockwise(footprint))),
      [oriented],
    )
    .map((piece) => ({
      outline: withoutAddedStraightCorners(piece.outline, inputCorners),
      holes: piece.holes.map((hole) => withoutAddedStraightCorners(hole, inputCorners)),
    }))
}

/** The total area of the regions: each outline's area less the areas of its holes. */
export function regionsArea(regions: readonly PlanRegion[]): number {
  return regions.reduce(
    (sum, region) =>
      sum +
      polygonArea(region.outline) +
      region.holes.reduce((holeSum, hole) => holeSum + polygonArea(hole), 0),
    0,
  )
}
