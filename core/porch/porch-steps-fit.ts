import { woundByArea } from '../geometry/convex-loop-rules'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { edgeLength, flightLiesWithin } from './porch-flight-span'
import { woundStoredPorch } from './porch-rules'
import { flightsSlidApart } from './porch-steps-slide'

/** A flight on its edge, with the edge's length and the flight's place in the stored list. */
interface FlightOnEdge {
  readonly flight: PorchSteps
  readonly length: number
  /** Keys the flight by position in the list, since stored ids may repeat. */
  readonly order: number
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
  outline: readonly PorchEdge[],
): FlightOnEdge[] {
  const edge = outline.find((candidate) => candidate.id === flight.edgeId)
  if (edge === undefined || edge.kind !== 'open') return []
  const length = edgeLength(outline, edge)
  if (length <= LENGTH_TOLERANCE_MM) return []
  return [{ flight: flightFittedTo(flight, length), length, order }]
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
  const stored = woundStoredPorch(porch).steps
  const wound = woundByArea(outline).edges
  const alone = stored.flatMap((flight, order) => flightAloneOnEdge(flight, order, wound))
  const fitted = flightsSlidOnEdges(alone)
  const unchanged =
    fitted.length === stored.length && fitted.every((flight, index) => flight === stored[index])
  return unchanged ? stored : fitted
}
