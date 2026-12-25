import { nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { distanceToSegment } from '../geometry/segment'
import { JOIN_DISTANCE_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'

/** Where an outline edge ends, which is where the next edge starts. */
export function edgeEnd(outline: readonly PorchEdge[], edge: PorchEdge): Point {
  return nextOf(outline, outline.indexOf(edge), edge).start
}

/** The length of an outline edge, from its start to the start of the next edge. */
export function edgeLength(outline: readonly PorchEdge[], edge: PorchEdge): number {
  return distance(edge.start, edgeEnd(outline, edge))
}

/**
 * The edge of the outline nearest the point, when it is open and the point lies within the joining
 * distance of it. A point can lie a little off its own edge, and near a corner also within that
 * distance of the next edge.
 */
export function openEdgeThrough(
  outline: readonly PorchEdge[],
  point: Point,
): PorchEdge | undefined {
  const [nearest] = outline
    .map((edge) => ({ edge, gap: distanceToSegment(point, edge.start, edgeEnd(outline, edge)) }))
    .sort((first, second) => first.gap - second.gap)
  return nearest?.edge.kind === 'open' && nearest.gap <= JOIN_DISTANCE_MM ? nearest.edge : undefined
}

/** The longest of the candidate edges, the first of them on a tie in length; undefined when none. */
export function longestEdge(
  outline: readonly PorchEdge[],
  candidates: readonly PorchEdge[],
): PorchEdge | undefined {
  return candidates.reduce<PorchEdge | undefined>(
    (best, edge) =>
      best === undefined || edgeLength(outline, edge) > edgeLength(outline, best) ? edge : best,
    undefined,
  )
}

/** Where the flight starts along its edge. */
export function startOf(flight: PorchSteps): number {
  return flight.position - flight.width / 2
}

/** Where the flight ends along its edge. */
export function endOf(flight: PorchSteps): number {
  return flight.position + flight.width / 2
}

/** Whether `later` starts before `earlier` ends by more than the length tolerance. */
export function startsBeforeEndOf(later: PorchSteps, earlier: PorchSteps): boolean {
  return startOf(later) < endOf(earlier) - LENGTH_TOLERANCE_MM
}

/** Whether two flights on one edge overlap by more than the length tolerance. */
export function flightsOverlap(first: PorchSteps, second: PorchSteps): boolean {
  return (
    first.edgeId === second.edgeId &&
    startsBeforeEndOf(first, second) &&
    startsBeforeEndOf(second, first)
  )
}

/** Whether the flight spans no farther than either end of an edge of this length. */
export function flightLiesWithin(flight: PorchSteps, length: number): boolean {
  return startOf(flight) >= -LENGTH_TOLERANCE_MM && endOf(flight) <= length + LENGTH_TOLERANCE_MM
}

/** The flight moved the least distance along an edge of this length, or narrowed to fill it. */
export function flightFittedTo(flight: PorchSteps, length: number): PorchSteps {
  if (flightLiesWithin(flight, length)) return flight
  if (flight.width > length) return { ...flight, width: length, position: length / 2 }
  const halfWidth = flight.width / 2
  const position = Math.min(Math.max(flight.position, halfWidth), length - halfWidth)
  return { ...flight, position }
}
