import { useRef } from 'react'
import { addPorchSteps, freeOpenEdgeSegments, type FlightCandidate } from '../../../core'
import { useEditorSession } from '../../../bridge'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { porchStepsGhost } from './porch-steps-ghost'
import { houseRefusalSentence, PORCH_STEPS_REFUSED_SENTENCE } from './porch-tool-messages'
import { useFinishStepsPlacement } from './use-finish-steps-placement'
import { usePorchContext } from './use-porch-steps-candidate'
import type { PorchOnFloor } from './use-selected-porch'

export interface FlightPlacement {
  readonly isSpent: () => boolean
  readonly place: (selected: PorchOnFloor, candidate: FlightCandidate | undefined) => boolean
}

/**
 * Adds the flight of a snapped candidate, in one undo step, and returns to Select. A floating
 * candidate, or none, says where steps go, or what of the house is in the way, and leaves the tool
 * armed. A flight a rule refuses shows
 * the rule's sentence and leaves the tool armed with its ghost. Either refusal keeps the candidate
 * point of the feedback, so the arrow keys and Enter go on from it. Answers whether it added the
 * flight.
 *
 * The first flight added spends the placement at once, because a second press can arrive before the
 * return to Select is rendered. A spent placement does nothing.
 */
export function useFlightPlacement(): FlightPlacement {
  const spent = useRef(false)
  const session = useEditorSession()
  const { show, feedback } = useToolFeedback()
  const contextOf = usePorchContext()
  const finishPlacement = useFinishStepsPlacement()
  const place: FlightPlacement['place'] = (selected, candidate) => {
    if (spent.current) return false
    const context = contextOf(selected)
    const showRefusal = (notice: string): false => {
      show({
        notice,
        marks: freeOpenEdgeSegments(selected.porch, context),
        ...(feedback.candidate && { candidate: feedback.candidate }),
        ...(candidate && { ghost: porchStepsGhost(candidate, context) }),
      })
      return false
    }
    if (candidate?.kind !== 'snapped') {
      const houseSentence = houseRefusalSentence(candidate, selected.porch, context)
      return showRefusal(houseSentence ?? PORCH_STEPS_REFUSED_SENTENCE)
    }
    const { flight } = candidate.preview
    const outcome = session.dispatch(addPorchSteps(selected.floorId, selected.porch.id, flight))
    if (outcome.status === 'rejected') return showRefusal(outcome.rejection.message)
    spent.current = true
    finishPlacement()
    return true
  }
  return { isSpent: () => spent.current, place }
}
