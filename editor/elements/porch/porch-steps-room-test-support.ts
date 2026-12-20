import {
  freeOpenEdgeSegments,
  NEW_PORCH_STEPS_WIDTH_MM,
  withNewPorchSteps,
  woundStoredPorch,
  type Porch,
  type PorchEdge,
} from '../../../core'
import { frontPorch } from './porch-steps-test-support'

const HALF_A_FLIGHT = 0.5

function lengthOf(porch: Porch, edge: PorchEdge): number {
  const index = porch.outline.indexOf(edge)
  const end = porch.outline[(index + 1) % porch.outline.length]!.start
  return Math.hypot(end.x - edge.start.x, end.y - edge.start.y)
}

/** The porch with one more flight centered at `position` along the edge. */
function withFlightAt(porch: Porch, edge: PorchEdge, position: number): Porch {
  const steps = withNewPorchSteps(porch, { edgeId: edge.id, position })
  if (steps === undefined) throw new Error(`Edge ${edge.id} has no room at ${position}`)
  return { ...porch, steps }
}

/**
 * The front porch with a flight at the middle of every open side. The two short sides have no room
 * left, and the long far side, which held the first flight, has room on either side of it.
 */
export function frontPorchWithAFlightOnEveryOpenSide(): Porch {
  const wound = woundStoredPorch(frontPorch())
  const porch = wound.outline
    .filter((edge) => edge.kind === 'open')
    .filter((edge) => !wound.steps.some((flight) => flight.edgeId === edge.id))
    .reduce((current, edge) => withFlightAt(current, edge, lengthOf(wound, edge) / 2), wound)
  if (freeOpenEdgeSegments(porch).length === 0) throw new Error('The porch has no room left')
  return porch
}

/** The porch above with the whole length of its long far side taken by flights, so no side has room. */
export function frontPorchWithNoRoomForAFlight(): Porch {
  const full = frontPorchWithAFlightOnEveryOpenSide()
  const longest = full.outline
    .filter((edge) => edge.kind === 'open')
    .reduce((best, edge) => (lengthOf(full, edge) > lengthOf(full, best) ? edge : best))
  const slots = Math.floor(lengthOf(full, longest) / NEW_PORCH_STEPS_WIDTH_MM)
  let porch = full
  for (let slot = 0; slot < slots; slot += 1) {
    const steps = withNewPorchSteps(porch, {
      edgeId: longest.id,
      position: NEW_PORCH_STEPS_WIDTH_MM * (slot + HALF_A_FLIGHT),
    })
    if (steps !== undefined) porch = { ...porch, steps }
  }
  if (freeOpenEdgeSegments(porch).length > 0) throw new Error('The porch still has room')
  return porch
}
