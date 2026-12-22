import { candidateFlight, porchFlightPrimitives, type FlightCandidate } from '../../../core'
import type { ToolGhost } from '../../tools/tool-feedback-context'

/** The candidate's flight as the plan draws a placed one, its treads and arrow, and then its span. */
export function porchStepsGhost(candidate: FlightCandidate): ToolGhost {
  const { derived, span } = candidateFlight(candidate)
  const shapes = porchFlightPrimitives(derived).map(({ shape, points }) => ({
    points,
    closed: shape === 'polygon',
  }))
  return {
    shapes: [...shapes, { points: span, closed: false }],
    prisms: [],
    snapped: candidate.kind === 'snapped',
  }
}
