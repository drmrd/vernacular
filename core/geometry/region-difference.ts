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

/** Whether `point` is inside the region's outline and in none of its holes. */
export function pointInRegion(point: Point, region: PlanRegion): boolean {
  return (
    pointInPolygon(point, region.outline) &&
    !region.holes.some((hole) => pointInPolygon(point, hole))
  )
}

/** A directed side of a ring, from its start to its end. */
export interface Edge {
  readonly from: Point
  readonly to: Point
}

export function ringEdges(ring: readonly Point[]): Edge[] {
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

function splitEdges(edges: readonly Edge[], cutters: readonly Edge[]): Edge[] {
  return edges.flatMap((edge) => {
    const corners = [edge.from, ...splitPointsAlong(edge, cutters), edge.to]
    return corners.slice(1).map((to, index) => ({ from: corners[index] ?? to, to }))
  })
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
 * The edges, split at the corners of `ring` on them and where its sides cross them, parted by
 * whether each part runs along a side of `ring`.
 */
export function partEdgesByRing(edges: readonly Edge[], ring: readonly Point[]) {
  const parts = splitEdges(edges, ringEdges(ring))
  const runsAlong = (edge: Edge) => sideAlong(edge, ring) !== undefined
  return { along: parts.filter(runsAlong), apart: parts.filter((edge) => !runsAlong(edge)) }
}

/**
 * A footprint edge stays when its midpoint is in the region and it runs along none of its sides.
 * Only an edge with both ends on a side runs along it, so a short step from a side to a footprint
 * corner just past the tolerance stays, though its midpoint lies within the tolerance of the side.
 */
function keepsFootprintEdge(edge: Edge, region: PlanRegion): boolean {
  const middle = midpoint(edge.from, edge.to)
  return (
    pointInRegion(middle, region) &&
    [region.outline, ...region.holes].every((ring) => sideAlong(edge, ring) === undefined)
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

/**
 * The chain of edges from `start`, each taken from `unused`. It stops at the edge that returns
 * to its start, or, left open, where no unused edge continues it.
 */
function chainFrom(start: Edge, unused: Set<Edge>): Edge[] {
  const chain: Edge[] = []
  let edge: Edge | undefined = start
  while (edge !== undefined) {
    const current: Edge = edge
    unused.delete(current)
    chain.push(current)
    edge = pointsCoincide(current.to, start.from)
      ? undefined
      : [...unused].find((next) => pointsCoincide(next.from, current.to))
  }
  return chain
}

/** The chains the edges link into, each edge used once and the first match taken at a junction. */
function linkedChains(edges: readonly Edge[]): Edge[][] {
  const unused = new Set(edges)
  const chains: Edge[][] = []
  for (const start of edges) {
    if (unused.has(start)) chains.push(chainFrom(start, unused))
  }
  return chains
}

/** Whether the chain's last edge returns to the start of its first. */
function closesOnItself(chain: readonly Edge[]): boolean {
  const first = chain[0]
  const last = chain.at(-1)
  return first !== undefined && last !== undefined && pointsCoincide(last.to, first.from)
}

/**
 * The outline that takes `hole`: of the outlines that hold every corner of it, the one with the
 * smallest area. Undefined when no outline holds it.
 */
function innermostOutline(
  hole: readonly Point[],
  outlines: readonly (readonly Point[])[],
): readonly Point[] | undefined {
  return outlines
    .filter((outline) => hole.every((corner) => pointInPolygon(corner, outline)))
    .sort((first, second) => polygonArea(first) - polygonArea(second))[0]
}

function regionsFromRings(rings: readonly Point[][]): PlanRegion[] {
  const outlines = rings.filter((ring) => polygonArea(ring) > 0)
  const holes = rings.filter((ring) => polygonArea(ring) < 0)
  return outlines.map((outline) => ({
    outline,
    holes: holes.filter((hole) => innermostOutline(hole, outlines) === outline),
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
    .filter((edge) => keepsFootprintEdge(edge, region))
    .map((edge) => ({ from: edge.to, to: edge.from }))
  const chains = linkedChains([...keptRegionEdges, ...keptFootprintEdges])
  return chains.every(closesOnItself)
    ? regionsFromRings(chains.map((chain) => chain.map((edge) => edge.from)))
    : [region]
}

/** The ring on the derived grid, wound counterclockwise. */
function snappedCounterclockwise(ring: readonly Point[]): Point[] {
  const snapped = ring.map(snapPointToDerivedGrid)
  return polygonArea(snapped) < 0 ? snapped.reverse() : snapped
}

/** Whether `ring` runs straight through `corner`, its corner at `index`, within tolerance. */
function isStraightCorner(corner: Point, index: number, ring: readonly Point[]): boolean {
  const previous = ring[(index + ring.length - 1) % ring.length] ?? corner
  const next = ring[(index + 1) % ring.length] ?? corner
  return pointOnSegment(corner, previous, next, LENGTH_TOLERANCE_MM)
}

/**
 * The ring less each corner the boundary runs straight through, unless the input region already
 * ran straight through it there. Cutting adds such points where a footprint side meets a region
 * side, and it turns real corners straight where a footprint merges with a hole or fills to a
 * reflex corner; none of them bounds anything. A straight corner the caller drew stays, so the
 * outline keeps every point the input marked on a straight run. Each corner is judged against the
 * last corner kept before it, and the last corner against the first kept, so of the two ends of a
 * short step only one goes.
 */
function withoutAddedStraightCorners(
  ring: readonly Point[],
  inputStraightCorners: readonly Point[],
): Point[] {
  return ring.reduce<Point[]>((kept, corner, index) => {
    const previous = kept.at(-1) ?? ring.at(-1) ?? corner
    const next = (index === ring.length - 1 ? kept[0] : ring[index + 1]) ?? corner
    const isAddedStraightCorner =
      pointOnSegment(corner, previous, next, LENGTH_TOLERANCE_MM) &&
      !inputStraightCorners.some((inputCorner) => pointsCoincide(inputCorner, corner))
    return isAddedStraightCorner ? kept : [...kept, corner]
  }, [])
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
  const inputStraightCorners = [oriented.outline, ...oriented.holes].flatMap((ring) =>
    ring.filter(isStraightCorner),
  )
  return footprints
    .filter((footprint) => !isDegeneratePolygon(footprint))
    .reduce<PlanRegion[]>(
      (pieces, footprint) =>
        pieces.flatMap((piece) => subtractFootprint(piece, snappedCounterclockwise(footprint))),
      [oriented],
    )
    .map((piece) => ({
      outline: withoutAddedStraightCorners(piece.outline, inputStraightCorners),
      holes: piece.holes.map((hole) => withoutAddedStraightCorners(hole, inputStraightCorners)),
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
