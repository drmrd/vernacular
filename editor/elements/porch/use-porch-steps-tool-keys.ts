import { useEditorSession } from '../../../bridge'
import { CANDIDATE_STEP_MM, nudgeCandidate } from '../../plan/keyboard-candidate'
import { keyBelongsElsewhere, useArmedToolKeydown } from '../../plan/keyboard-guard'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { porchStepsGhostSentence } from './porch-tool-messages'
import { useKeyboardGhostFeedback } from './use-keyboard-ghost-feedback'
import type { PorchOnFloor } from './use-selected-porch'

/**
 * The arrow keys move the candidate one step and the ghost with it, snapped to the open side in
 * reach or floating, and say where it stands. They dispatch nothing.
 */
export function usePorchStepsToolKeys(selected: PorchOnFloor | undefined): void {
  const session = useEditorSession()
  const { show, feedback } = useToolFeedback()
  const ghostAt = useKeyboardGhostFeedback()
  useArmedToolKeydown(true, (event) => {
    if (keyBelongsElsewhere(event) || selected === undefined) return
    const { candidate } = feedback
    const next = candidate && nudgeCandidate(candidate, event.key, CANDIDATE_STEP_MM)
    if (!next) return
    event.preventDefault()
    const { units } = session.getProject().meta
    show(
      ghostAt(selected, next, (name, flight) =>
        porchStepsGhostSentence(name, flight.position, units),
      ),
    )
  })
}
