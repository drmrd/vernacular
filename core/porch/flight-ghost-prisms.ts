import { leftNormal, negate, shift } from '../geometry/vector'
import type { Point } from '../model/types'
import type { GhostPrism } from '../scene/placement-ghost'
import { candidateFlight, type DrawnFlight, type FlightCandidate } from './flight-candidate'
import { flightBlocks } from './porch-flight-blocks'
import type { PorchContext } from './porch-levels'

/** How far out from the deck face the ghost of a flight with no tread stands. */
const FLIGHT_GHOST_PLATE_THICKNESS_MM = 50

/** A thin plate on the deck face across the span, from the grade up to the deck top. */
function deckFacePlate({ derived, span }: DrawnFlight, raise: number): GhostPrism {
  const [start, end] = span
  const outward = negate(leftNormal(start, end))
  const out = (point: Point): Point => shift(point, outward, FLIGHT_GHOST_PLATE_THICKNESS_MM)
  return {
    footprint: [start, out(start), out(end), end],
    bottom: derived.bottom + raise,
    top: derived.bottom + derived.riserCount * derived.riserHeight + raise,
  }
}

/**
 * The prisms of the 3D ghost of a candidate flight, in world heights: one per block of the flight,
 * or one thin plate on the deck face for a flight with risers and no tread. A
 * floating flight is raised by its lift. `context` must be the one the candidate was built with,
 * since the candidate's heights already hold that context's grade.
 */
export function flightGhostPrisms(candidate: FlightCandidate, context: PorchContext): GhostPrism[] {
  const flight = candidateFlight(candidate)
  const { derived } = flight
  const raise = context.floor.elevation + flight.lift
  if (derived.treads.length > 0) {
    return flightBlocks(derived).map(({ footprint, bottom, top }) => ({
      footprint,
      bottom: bottom + raise,
      top: top + raise,
    }))
  }
  return derived.riserCount > 0 ? [deckFacePlate(flight, raise)] : []
}
