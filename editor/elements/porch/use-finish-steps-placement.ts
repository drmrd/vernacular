import { useReturnToSelect, type ToolFeedback } from '../../tools/tool-feedback-context'
import { PORCH_STEPS_ADDED_SENTENCE } from './porch-tool-messages'

export const STEPS_ADDED: ToolFeedback = {
  announcement: PORCH_STEPS_ADDED_SENTENCE,
  transient: true,
}

/** Returns to Select after a flight was added, and says so. */
export function useFinishStepsPlacement(): () => void {
  const returnToSelect = useReturnToSelect()
  return () => returnToSelect(STEPS_ADDED)
}
