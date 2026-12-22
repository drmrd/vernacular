import {
  addPorchSteps,
  freeOpenEdgeSegments,
  type FlightCandidate,
  type Point,
} from '../../../core'
import { useEditorSession } from '../../../bridge'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { porchStepsGhost } from './porch-steps-ghost'
import { PORCH_STEPS_REFUSED_SENTENCE } from './porch-tool-messages'
import { useFinishStepsPlacement } from './use-finish-steps-placement'
import { usePorchContext, usePorchStepsCandidate } from './use-porch-steps-candidate'
import type { PorchOnFloor } from './use-selected-porch'

/**
 * Adds the flight of a snapped candidate, in one undo step, and returns to Select. A floating
 * candidate, or none, says where steps go and leaves the tool armed. A flight a rule refuses shows
 * the rule's sentence and leaves the tool armed with its ghost. Either refusal keeps the candidate
 * point of the feedback, so the arrow keys and Enter go on from it. Answers whether it added the
 * flight.
 */
export function usePlaceFlightCandidate(): (
  selected: PorchOnFloor,
  candidate: FlightCandidate | undefined,
) => boolean {
  const session = useEditorSession()
  const { show, feedback } = useToolFeedback()
  const contextOf = usePorchContext()
  const finishPlacement = useFinishStepsPlacement()
  return (selected, candidate) => {
    const showRefusal = (notice: string): false => {
      show({
        notice,
        marks: freeOpenEdgeSegments(selected.porch),
        ...(feedback.candidate && { candidate: feedback.candidate }),
        ...(candidate && { ghost: porchStepsGhost(candidate, contextOf(selected)) }),
      })
      return false
    }
    if (candidate?.kind !== 'snapped') return showRefusal(PORCH_STEPS_REFUSED_SENTENCE)
    const { flight } = candidate.preview
    const outcome = session.dispatch(addPorchSteps(selected.floorId, selected.porch.id, flight))
    if (outcome.status === 'rejected') return showRefusal(outcome.rejection.message)
    finishPlacement()
    return true
  }
}

/**
 * Adds the flight of the ghost a point of the plan snaps, as `usePlaceFlightCandidate` does. No
 * point says where steps go and leaves the tool armed.
 */
export function usePlacePorchSteps(): (
  selected: PorchOnFloor,
  point: Point | undefined,
) => boolean {
  const candidateAt = usePorchStepsCandidate()
  const placeCandidate = usePlaceFlightCandidate()
  return (selected, point) => placeCandidate(selected, point && candidateAt(selected, point))
}
