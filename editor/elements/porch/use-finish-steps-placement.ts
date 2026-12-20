import { useReturnToSelect } from '../../tools/tool-feedback-context'
import { PORCH_STEPS_ADDED_SENTENCE } from './porch-tool-messages'

/** Returns to Select after a flight was added, and says so. */
export function useFinishStepsPlacement(): () => void {
  const returnToSelect = useReturnToSelect()
  return () => returnToSelect({ announcement: PORCH_STEPS_ADDED_SENTENCE, transient: true })
}
