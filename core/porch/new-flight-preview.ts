import { shift, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import {
  NEW_PORCH_STEPS_TREAD_DEPTH_MM,
  withNewPorchSteps,
  type NewFlightPlace,
} from './new-porch-steps'
import { edgeEnd, endOf, startOf } from './porch-flight-span'
import { porchLevels, type PorchContext } from './porch-levels'
import { flightTreadCount, porchFlights, type PorchFlight } from './porch-steps'
import { woundStoredPorch } from './porch-winding'

/** The flight a placement at a place adds, before it is added. */
export interface NewFlightPreview {
  /** The flight a placement at the place adds, in the wound frame, as `withNewPorchSteps` gives it. */
  readonly flight: PorchSteps
  /** The flight derived down to the grade, as `porchFlights` gives it for the wound porch. */
  readonly derived: PorchFlight
  /** The flight's two ends on the deck edge, in plan millimeters, counterclockwise. */
  readonly span: readonly [Point, Point]
}

/** The flight's two ends on its edge of the wound outline, the edge-start side first. */
function spanOnEdge(
  outline: readonly PorchEdge[],
  edge: PorchEdge,
  flight: PorchSteps,
): readonly [Point, Point] {
  const along = unit(subtract(edgeEnd(outline, edge), edge.start))
  return [shift(edge.start, along, startOf(flight)), shift(edge.start, along, endOf(flight))]
}

/** Undefined where `withNewPorchSteps(porch, place, context)` is undefined. */
export function newFlightPreview(
  porch: Porch,
  place: NewFlightPlace,
  context: PorchContext,
): NewFlightPreview | undefined {
  const wound = woundStoredPorch(porch)
  const edge = wound.outline.find((candidate) => candidate.id === place.edgeId)
  const flight = withNewPorchSteps(wound, place, context)?.at(-1)
  if (edge === undefined || flight === undefined) return undefined
  const [derived] = porchFlights({ ...wound, steps: [flight] }, porchLevels(wound, context))
  return derived && { flight, derived, span: spanOnEdge(wound.outline, edge, flight) }
}

/** How far a new flight reaches out from the deck edge: its treads times their depth; 0 with none. */
export function newFlightRun(porch: Porch, context: PorchContext): number {
  return flightTreadCount(porchLevels(porch, context)) * NEW_PORCH_STEPS_TREAD_DEPTH_MM
}
