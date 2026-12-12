import { woundByArea, type WoundLoop } from '../geometry/convex-loop-rules'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { edgeLength } from './porch-flight-span'

/** A flight keeps its place in plan when its edge is reversed; a flight on no edge stays as it is. */
function flightOnReversedEdge(flight: PorchSteps, outline: readonly PorchEdge[]): PorchSteps {
  const edge = outline.find((candidate) => candidate.id === flight.edgeId)
  if (edge === undefined) return flight
  return { ...flight, position: edgeLength(outline, edge) - flight.position }
}

/** The porch on its wound outline, with each flight mirrored when the winding was reversed. */
export function porchOnWoundOutline(porch: Porch, wound: WoundLoop<PorchEdge>): Porch {
  if (!wound.reversed) return porch
  return {
    ...porch,
    outline: wound.edges,
    steps: porch.steps.map((flight) => flightOnReversedEdge(flight, wound.edges)),
  }
}

/**
 * The stored porch wound counterclockwise by its signed area alone, flights on stored edges moved
 * along. It checks no rule and never throws, so an outline edit can repair a stored loop that
 * breaks a rule, and an outline or steps edit can repair stored flights.
 */
export function woundStoredPorch(porch: Porch): Porch {
  return porchOnWoundOutline(porch, woundByArea(porch.outline))
}
