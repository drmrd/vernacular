import {
  checkLoopShape,
  cornersOf,
  woundByArea,
  woundConvexLoop,
  type WoundLoop,
} from '../geometry/convex-loop-rules'
import { hasInsideCorner, rightAngleLoopFault } from '../geometry/right-angle-loop'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { requireRule } from '../model/require-rule'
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

/**
 * The outline wound counterclockwise. Throws an Error that names the broken rule unless the outline
 * is strictly convex, or right-angled with inside corners and simple (ADR-0281).
 */
export function woundPorchOutline(outline: readonly PorchEdge[]): WoundLoop<PorchEdge> {
  const corners = cornersOf(outline)
  if (!hasInsideCorner(corners)) return woundConvexLoop(outline, 'porch')
  checkLoopShape(outline, 'porch')
  const fault = rightAngleLoopFault(corners)
  requireRule(
    fault !== 'crosses-itself',
    'porch/outline-crossing',
    'A porch outline must not cross itself',
  )
  requireRule(
    fault !== 'not-square',
    'porch/outline-square-corners',
    'A porch outline with an inside corner must have square corners',
  )
  return woundByArea(outline)
}
