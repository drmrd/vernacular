import type { Point } from '../model/types'
import { distance } from './point'
import { pointOnSegment, segmentIntersection } from './segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide, snapPointToDerivedGrid } from './tolerance'

/** A directed side of a ring, or a part of one, from its start to its end. */
export interface PlanEdge {
  readonly from: Point
  readonly to: Point
}

export function ringEdges(ring: readonly Point[]): PlanEdge[] {
  return ring.map((from, index) => ({ from, to: ring[(index + 1) % ring.length] ?? from }))
}

function hasEndOn(side: PlanEdge, other: PlanEdge): boolean {
  return [side.from, side.to].some((end) =>
    pointOnSegment(end, other.from, other.to, LENGTH_TOLERANCE_MM),
  )
}

function sidesTouch(side: PlanEdge, other: PlanEdge): boolean {
  return (
    hasEndOn(side, other) ||
    hasEndOn(other, side) ||
    segmentIntersection(side.from, side.to, other.from, other.to) !== null
  )
}

/**
 * Whether two sides of the ring that are not neighbors cross or touch. Neighboring sides are not
 * compared, so the caller first drops each corner that is on the side between its neighbors.
 */
export function crossesItself(ring: readonly Point[]): boolean {
  const sides = ringEdges(ring)
  return sides.some((side, index) => {
    // The last side meets the first one at a corner, so only the first side leaves it out.
    const laterSidesApart = sides.slice(index + 2, index === 0 ? -1 : undefined)
    return laterSidesApart.some((other) => sidesTouch(side, other))
  })
}

function cornersOn(edge: PlanEdge, cutters: readonly PlanEdge[]): Point[] {
  return cutters
    .flatMap((cutter) => [cutter.from, cutter.to])
    .filter((corner) => pointOnSegment(corner, edge.from, edge.to, LENGTH_TOLERANCE_MM))
}

/**
 * The points that split `edge`: the cutter ends on it and the crossings of the cutters, less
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

function sideAmong(edge: PlanEdge, sides: readonly PlanEdge[]): PlanEdge | undefined {
  return sides.find(
    (side) =>
      pointOnSegment(edge.from, side.from, side.to, LENGTH_TOLERANCE_MM) &&
      pointOnSegment(edge.to, side.from, side.to, LENGTH_TOLERANCE_MM),
  )
}

/** The side of `ring` that both ends of `edge` lie on, within the length tolerance. */
export function sideAlong(edge: PlanEdge, ring: readonly Point[]): PlanEdge | undefined {
  return sideAmong(edge, ringEdges(ring))
}

/** Edges parted by whether each runs along one of some sides, in either direction. */
export interface PartedEdges {
  readonly along: readonly PlanEdge[]
  readonly apart: readonly PlanEdge[]
}

/**
 * The edges, split at both ends of each of the `sides` on them and where a side crosses them,
 * parted by whether each part runs along a side. The sides need not join into a ring.
 */
export function splitEdgesAlong(
  edges: readonly PlanEdge[],
  sides: readonly PlanEdge[],
): PartedEdges {
  const parts = splitEdges(edges, sides)
  const runsAlong = (edge: PlanEdge) => sideAmong(edge, sides) !== undefined
  return { along: parts.filter(runsAlong), apart: parts.filter((edge) => !runsAlong(edge)) }
}

/** The edges, split and parted by the sides of `ring`, as `splitEdgesAlong` does. */
export function splitEdgesAlongRing(
  edges: readonly PlanEdge[],
  ring: readonly Point[],
): PartedEdges {
  return splitEdgesAlong(edges, ringEdges(ring))
}
