import { useContext } from 'react'
import { flushSync } from 'react-dom'
import { ActiveToolContext, DEFAULT_TOOL } from '../../tools/active-tool-context'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { PORCH_STEPS_ADDED_SENTENCE } from './porch-tool-messages'

/** Returns to Select after a flight was added, and says so. */
export function useFinishStepsPlacement(): () => void {
  const setTool = useContext(ActiveToolContext)?.setTool
  const { show } = useToolFeedback()
  return () => {
    // A change of tool empties the feedback, so the sentence is shown once the change is done.
    flushSync(() => setTool?.(DEFAULT_TOOL))
    show({ announcement: PORCH_STEPS_ADDED_SENTENCE, transient: true })
  }
}
