import { useEffect } from 'react'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { PORCH_STEPS_ARMED_SENTENCE } from './porch-tool-messages'

/** Says what to click once the placement is armed, after the change of tool has emptied the feedback. */
export function usePorchStepsTool(): ToolPointerHandlers {
  const { show } = useToolFeedback()
  useEffect(() => {
    show({ announcement: PORCH_STEPS_ARMED_SENTENCE })
  }, [show])
  return {}
}
