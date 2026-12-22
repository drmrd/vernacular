import { useCallback } from 'react'
import {
  flightCandidate,
  resolveGradeElevation,
  type FlightCandidate,
  type Point,
} from '../../../core'
import { useEditorSession } from '../../../bridge'
import { useSnapRadiusMm } from '../../plan/use-snap-radius'
import type { PorchOnFloor } from './use-selected-porch'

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
