import type { Point } from '../model/types'
import { distance } from './point'
import { pointOnSegment, segmentIntersection } from './segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide, snapPointToDerivedGrid } from './tolerance'

/** A directed side of a ring, from its start to its end. */
export interface PlanEdge {
  readonly from: Point
  readonly to: Point
}

export function ringEdges(ring: readonly Point[]): PlanEdge[] {
  return ring.map((from, index) => ({ from, to: ring[(index + 1) % ring.length] ?? from }))
}

function cornersOn(edge: PlanEdge, cutters: readonly PlanEdge[]): Point[] {
  return cutters
    .map((cutter) => cutter.from)
    .filter((corner) => pointOnSegment(corner, edge.from, edge.to, LENGTH_TOLERANCE_MM))
}

/**
 * The points that split `edge`: the cutter corners on it and the crossings of the cutters, less
 * any that coincide with the edge's ends or with one another, in order from `edge.from`.
 */
function splitPointsAlong(edge: PlanEdge, cutters: readonly PlanEdge[]): Point[] {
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

export function splitEdges(edges: readonly PlanEdge[], cutters: readonly PlanEdge[]): PlanEdge[] {
  return edges.flatMap((edge) => {
    const corners = [edge.from, ...splitPointsAlong(edge, cutters), edge.to]
    return corners.slice(1).map((to, index) => ({ from: corners[index] ?? to, to }))
  })
}

/** The side of `ring` that both ends of `edge` lie on, within the length tolerance. */
export function sideAlong(edge: PlanEdge, ring: readonly Point[]): PlanEdge | undefined {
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
export function splitEdgesAlongRing(
  edges: readonly PlanEdge[],
  ring: readonly Point[],
): { readonly along: readonly PlanEdge[]; readonly apart: readonly PlanEdge[] } {
  const parts = splitEdges(edges, ringEdges(ring))
  const runsAlong = (edge: PlanEdge) => sideAlong(edge, ring) !== undefined
  return { along: parts.filter(runsAlong), apart: parts.filter((edge) => !runsAlong(edge)) }
}
