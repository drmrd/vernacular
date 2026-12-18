import type { Point } from '../model/types'
import { distance, midpoint } from './point'
import { pointInPolygon, polygonArea } from './polygon'
import { segmentIntersection } from './segment'
import { pointsCoincide } from './tolerance'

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

function regionContains(region: PlanRegion, point: Point): boolean {
  return (
    pointInPolygon(point, region.outline) &&
    !region.holes.some((hole) => pointInPolygon(point, hole))
  )
}

function ringFrom(start: Edge, unused: Set<Edge>): Point[] {
  const corners: Point[] = []
  let edge: Edge | undefined = start
  while (edge !== undefined) {
    const current: Edge = edge
    unused.delete(current)
    corners.push(current.from)
    edge = [...unused].find((next) => pointsCoincide(next.from, current.to))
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
  const outlines = rings.filter((ring) => polygonArea(ring) > 0)
  const holes = rings.filter((ring) => polygonArea(ring) < 0)
  return outlines.map((outline) => ({
    outline,
    holes: holes.filter((hole) => hole.every((corner) => pointInPolygon(corner, outline))),
  }))
}

function subtractFootprint(region: PlanRegion, footprint: readonly Point[]): PlanRegion[] {
  const regionEdges = [region.outline, ...region.holes].flatMap(ringEdges)
  const footprintEdges = ringEdges(footprint)
  const keptRegionEdges = splitEdges(regionEdges, footprintEdges).filter(
    (edge) => !pointInPolygon(midpoint(edge.from, edge.to), footprint),
  )
  const keptFootprintEdges = splitEdges(footprintEdges, regionEdges)
    .filter((edge) => regionContains(region, midpoint(edge.from, edge.to)))
    .map((edge) => ({ from: edge.to, to: edge.from }))
  return regionsFromRings(linkedRings([...keptRegionEdges, ...keptFootprintEdges]))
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
  return footprints.reduce<PlanRegion[]>(
    (pieces, footprint) => pieces.flatMap((piece) => subtractFootprint(piece, footprint)),
    [region],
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
