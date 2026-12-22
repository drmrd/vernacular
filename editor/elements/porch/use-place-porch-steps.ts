import { addPorchSteps, freeOpenEdgeSegments, type Point } from '../../../core'
import { useEditorSession } from '../../../bridge'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { porchStepsGhost } from './porch-steps-ghost'
import { PORCH_STEPS_REFUSED_SENTENCE } from './porch-tool-messages'
import { useFinishStepsPlacement } from './use-finish-steps-placement'
import { usePorchStepsCandidate } from './use-porch-steps-candidate'
import type { PorchOnFloor } from './use-selected-porch'

/**
 * Adds the flight of the ghost a point snaps, in one undo step, and returns to Select. A point that
 * snaps no ghost, or no point, says where steps go and leaves the tool armed. Answers whether it
 * added the flight.
 */
export function usePlacePorchSteps(): (
  selected: PorchOnFloor,
  point: Point | undefined,
) => boolean {
  const session = useEditorSession()
  const { show } = useToolFeedback()
  const candidateAt = usePorchStepsCandidate()
  const finishPlacement = useFinishStepsPlacement()
  return (selected, point) => {
    const candidate = point && candidateAt(selected, point)
    if (candidate?.kind !== 'snapped') {
      show({
        notice: PORCH_STEPS_REFUSED_SENTENCE,
        marks: freeOpenEdgeSegments(selected.porch),
        ...(candidate && { ghost: porchStepsGhost(candidate) }),
      })
      return false
    }
    const { flight } = candidate.preview
    session.dispatch(addPorchSteps(selected.floorId, selected.porch.id, flight))
    finishPlacement()
    return true
  }
}
