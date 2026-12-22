import { useEditorSession } from '../../../bridge'
import { isActivationKey } from '../../plan/activation-keys'
import { pressedArmedToolControl } from '../../plan/focus-armed-tool-control'
import { CANDIDATE_STEP_MM, nudgeCandidate } from '../../plan/keyboard-candidate'
import { keyBelongsElsewhere, useArmedToolKeydown } from '../../plan/keyboard-guard'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { porchStepsGhostSentence } from './porch-tool-messages'
import { useKeyboardGhostFeedback } from './use-keyboard-ghost-feedback'
import { usePlacePorchSteps } from './use-place-porch-steps'
import type { PorchOnFloor } from './use-selected-porch'

/**
 * The arrow keys move the candidate one step and the ghost with it, snapped to the open side in
 * reach or floating, and say where it stands. They dispatch nothing. Enter or Space adds the flight
 * of the ghost at the candidate and gives the focus back to "Add steps".
 */
export function usePorchStepsToolKeys(selected: PorchOnFloor | undefined): void {
  const session = useEditorSession()
  const { show, feedback } = useToolFeedback()
  const ghostAt = useKeyboardGhostFeedback()
  const place = usePlacePorchSteps()
  useArmedToolKeydown(true, (event) => {
    if (keyBelongsElsewhere(event) || selected === undefined) return
    const { candidate } = feedback
    if (isActivationKey(event)) {
      event.preventDefault()
      const addSteps = pressedArmedToolControl()
      if (place(selected, candidate)) addSteps?.focus()
      return
    }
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
