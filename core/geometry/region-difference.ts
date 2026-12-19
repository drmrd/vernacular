import type { Point } from '../model/types'
import { distance, midpoint } from './point'
import { isDegeneratePolygon, pointInPolygon, polygonArea } from './polygon'
import { pointOnSegment, segmentIntersection } from './segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide, snapPointToDerivedGrid } from './tolerance'
import { dot, subtract } from './vector'

/** A plan area with an outline and the holes inside it. */
export interface PlanRegion {
  /** Counterclockwise. */
  readonly outline: readonly Point[]
  /** Each clockwise. */
  readonly holes: readonly (readonly Point[])[]
}

interface Edge {
  readonly from: Point
  readonly to: Point
}

function ringEdges(ring: readonly Point[]): Edge[] {
  return ring.map((from, index) => ({ from, to: ring[(index + 1) % ring.length] ?? from }))
}

function crossingsAlong(edge: Edge, cutters: readonly Edge[]): Point[] {
  return cutters
    .map((cutter) => segmentIntersection(edge.from, edge.to, cutter.from, cutter.to))
    .filter((crossing): crossing is Point => crossing !== null)
    .map(snapPointToDerivedGrid)
    .filter(
      (crossing) => !pointsCoincide(crossing, edge.from) && !pointsCoincide(crossing, edge.to),
    )
    .sort((first, second) => distance(edge.from, first) - distance(edge.from, second))
}

function splitEdges(edges: readonly Edge[], cutters: readonly Edge[]): Edge[] {
  return edges.flatMap((edge) => {
    const corners = [edge.from, ...crossingsAlong(edge, cutters), edge.to]
    return corners.slice(1).map((to, index) => ({ from: corners[index] ?? to, to }))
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

/**
 * A region edge outside the footprint stays. One along a footprint side stays only when the two
 * run opposite ways, so the region lies on one side and the footprint on the other.
 */
function keepsRegionEdge(edge: Edge, footprint: readonly Point[]): boolean {
  const middle = midpoint(edge.from, edge.to)
  const shared = sideThrough(middle, footprint)
  if (shared === undefined) return !pointInPolygon(middle, footprint)
  return dot(subtract(edge.to, edge.from), subtract(shared.to, shared.from)) < 0
}

function ringFrom(start: Edge, unused: Set<Edge>): Point[] {
  const corners: Point[] = []
  let edge: Edge | undefined = start
  while (edge !== undefined) {
    const current: Edge = edge
    unused.delete(current)
    corners.push(current.from)
    edge = pointsCoincide(current.to, start.from)
      ? undefined
      : [...unused].find((next) => pointsCoincide(next.from, current.to))
  }
  return corners
}

function linkedRings(edges: readonly Edge[]): Point[][] {
  const unused = new Set(edges)
  const rings: Point[][] = []
  for (const start of edges) {
    if (unused.has(start)) rings.push(ringFrom(start, unused))
  }
  return rings
}

function regionsFromRings(rings: readonly Point[][]): PlanRegion[] {
  const usable = rings.filter((ring) => !isDegeneratePolygon(ring))
  const outlines = usable.filter((ring) => polygonArea(ring) > 0)
  const holes = usable.filter((ring) => polygonArea(ring) < 0)
  return outlines.map((outline) => ({
    outline,
    holes: holes.filter((hole) => hole.every((corner) => pointInPolygon(corner, outline))),
  }))
}

function subtractFootprint(region: PlanRegion, footprint: readonly Point[]): PlanRegion[] {
  const regionEdges = [region.outline, ...region.holes].flatMap(ringEdges)
  const footprintEdges = ringEdges(footprint)
  const keptRegionEdges = splitEdges(regionEdges, footprintEdges).filter((edge) =>
    keepsRegionEdge(edge, footprint),
  )
  const keptFootprintEdges = splitEdges(footprintEdges, regionEdges)
    .filter((edge) => regionStrictlyContains(region, midpoint(edge.from, edge.to)))
    .map((edge) => ({ from: edge.to, to: edge.from }))
  return regionsFromRings(linkedRings([...keptRegionEdges, ...keptFootprintEdges]))
}

/** The ring on the derived grid, wound counterclockwise. */
function counterclockwise(ring: readonly Point[]): Point[] {
  const snapped = ring.map(snapPointToDerivedGrid)
  return polygonArea(snapped) < 0 ? snapped.reverse() : snapped
}

/**
 * The pieces of `region` left after each convex footprint is taken out of it. A footprint inside
 * the region becomes a hole, one across the outline notches it, and one that misses the region
 * leaves it whole. A footprint that divides the region leaves several pieces.
 */
export function subtractFootprints(
  region: PlanRegion,
  footprints: readonly (readonly Point[])[],
): PlanRegion[] {
  const oriented: PlanRegion = {
    outline: counterclockwise(region.outline),
    holes: region.holes.map((hole) => counterclockwise(hole).reverse()),
  }
  return footprints.reduce<PlanRegion[]>(
    (pieces, footprint) =>
      pieces.flatMap((piece) => subtractFootprint(piece, counterclockwise(footprint))),
    [oriented],
  )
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
