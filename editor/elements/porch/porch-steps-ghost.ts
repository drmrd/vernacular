import {
  candidateFlight,
  flightGhostPrisms,
  porchFlightPrimitives,
  type FlightCandidate,
  type PorchContext,
} from '../../../core'
import type { ToolGhost } from '../../tools/tool-feedback-context'

/**
 * Every shape of the plan symbol of the candidate's flight, without its line styles, then its span,
 * and the prisms the 3D pane draws of it.
 */
export function porchStepsGhost(candidate: FlightCandidate, context: PorchContext): ToolGhost {
  const { derived, span } = candidateFlight(candidate)
  const shapes = porchFlightPrimitives(derived).map(({ shape, points }) => ({
    points,
    closed: shape === 'polygon',
  }))
  return {
    shapes: [...shapes, { points: span, closed: false }],
    prisms: flightGhostPrisms(candidate, context),
    snapped: candidate.kind === 'snapped',
  }
}
