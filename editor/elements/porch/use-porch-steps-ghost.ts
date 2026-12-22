import { useCallback } from 'react'
import {
  candidateFlight,
  flightCandidate,
  porchFlightPrimitives,
  resolveGradeElevation,
  type FlightCandidate,
  type Point,
} from '../../../core'
import { useEditorSession } from '../../../bridge'
import { useSnapRadiusMm } from '../../plan/use-snap-radius'
import type { ToolGhost } from '../../tools/tool-feedback-context'
import type { PorchOnFloor } from './use-selected-porch'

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

/** The flight a placement on the selected porch would add for a point of the plan. */
export function usePorchStepsCandidate(): (
  selected: PorchOnFloor,
  point: Point,
) => FlightCandidate | undefined {
  const session = useEditorSession()
  const snapRadiusMm = useSnapRadiusMm()
  return useCallback(
    ({ floor, porch }, point) => {
      const gradeElevation = resolveGradeElevation(session.getProject().site)
      return flightCandidate(porch, { point, snapRadiusMm, lift: 0 }, { floor, gradeElevation })
    },
    [session, snapRadiusMm],
  )
}
