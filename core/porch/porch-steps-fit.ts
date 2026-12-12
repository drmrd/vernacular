import { nextOf, woundByArea } from '../geometry/convex-loop-rules'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { edgeLength, flightLiesWithin } from './porch-flight-span'
import { flightsSlidApart } from './porch-steps-slide'
import { woundStoredPorch } from './porch-winding'

/** A flight on its edge, with the edge's length and the flight's place in the stored list. */
interface FlightOnEdge {
  readonly flight: PorchSteps
  readonly length: number
  /** Keys the flight by position in the list, since stored ids may repeat. */
  readonly order: number
}

/** The stored outline and the new one, both wound counterclockwise. */
interface OutlineChange {
  readonly before: readonly PorchEdge[]
  readonly after: readonly PorchEdge[]
}

/** The unit vector along an outline edge, from its start toward the start of the next edge. */
function directionOf(outline: readonly PorchEdge[], edge: PorchEdge): Point {
  const end = nextOf(outline, outline.indexOf(edge), edge).start
  const length = edgeLength(outline, edge)
  return { x: (end.x - edge.start.x) / length, y: (end.y - edge.start.y) / length }
}

/** The flight's edge in the stored outline, or the new edge when the stored outline lacks it. */
function storedEdgeOrNew(flight: PorchSteps, edge: PorchEdge, change: OutlineChange): PorchEdge {
  return change.before.find((candidate) => candidate.id === flight.edgeId) ?? edge
}

/** The flight's center in plan, carried from the stored edge onto the line of the new edge. */
function positionCarriedTo(flight: PorchSteps, edge: PorchEdge, change: OutlineChange): number {
  const stored = storedEdgeOrNew(flight, edge, change)
  const storedDirection = directionOf(change.before, stored)
  const center = {
    x: stored.start.x + storedDirection.x * flight.position,
    y: stored.start.y + storedDirection.y * flight.position,
  }
  const direction = directionOf(change.after, edge)
  return (center.x - edge.start.x) * direction.x + (center.y - edge.start.y) * direction.y
}

/** The flight moved the least distance along an edge of this length, or narrowed to fill it. */
function flightFittedTo(flight: PorchSteps, length: number): PorchSteps {
  if (flightLiesWithin(flight, length)) return flight
  if (flight.width > length) return { ...flight, width: length, position: length / 2 }
  const halfWidth = flight.width / 2
  const position = Math.min(Math.max(flight.position, halfWidth), length - halfWidth)
  return { ...flight, position }
}

/** The flight fitted alone to its open edge, or none when that edge is gone, attached, or empty. */
function flightAloneOnEdge(
  flight: PorchSteps,
  order: number,
  change: OutlineChange,
): FlightOnEdge[] {
  const edge = change.after.find((candidate) => candidate.id === flight.edgeId)
  if (edge === undefined || edge.kind !== 'open') return []
  const length = edgeLength(change.after, edge)
  if (length <= LENGTH_TOLERANCE_MM) return []
  const position = positionCarriedTo(flight, edge, change)
  const carried = position === flight.position ? flight : { ...flight, position }
  return [{ flight: flightFittedTo(carried, length), length, order }]
}

/** The flights of one edge slid apart from each other; a flight that cannot fit is left out. */
function flightsSlidOnEdge(onEdge: readonly FlightOnEdge[]): FlightOnEdge[] {
  const first = onEdge[0]
  if (first === undefined) return []
  const byPosition = [...onEdge].sort(
    (earlier, later) => earlier.flight.position - later.flight.position,
  )
  const slid = flightsSlidApart(
    byPosition.map(({ flight }) => flight),
    first.length,
  )
  return byPosition.flatMap((entry, rank) => {
    const flight = slid[rank]
    return flight === undefined ? [] : [{ ...entry, flight }]
  })
}

/** Each flight slid apart from the others on its edge, kept in stored order. */
function flightsSlidOnEdges(alone: readonly FlightOnEdge[]): PorchSteps[] {
  const edgeIds = new Set(alone.map(({ flight }) => flight.edgeId))
  return [...edgeIds]
    .flatMap((edgeId) => flightsSlidOnEdge(alone.filter(({ flight }) => flight.edgeId === edgeId)))
    .sort((earlier, later) => earlier.order - later.order)
    .map(({ flight }) => flight)
}

/**
 * The flights of the porch fitted to a new outline, measured along it wound counterclockwise. The
 * stored porch is wound first, since a file may store it clockwise. A flight on an edge that is
 * gone, now attached, or now zero length is dropped, and flights on one edge slide apart to make
 * room, the last one dropped when they cannot all fit. When no flight changes, the wound stored
 * array is returned: the porch's own steps array when the porch is stored counterclockwise, or the
 * wound copy when it is stored clockwise.
 */
export function stepsFittedTo(porch: Porch, outline: readonly PorchEdge[]): PorchSteps[] {
  const storedPorch = woundStoredPorch(porch)
  const stored = storedPorch.steps
  const change = { before: storedPorch.outline, after: woundByArea(outline).edges }
  const alone = stored.flatMap((flight, order) => flightAloneOnEdge(flight, order, change))
  const fitted = flightsSlidOnEdges(alone)
  const unchanged =
    fitted.length === stored.length && fitted.every((flight, index) => flight === stored[index])
  return unchanged ? stored : fitted
}
