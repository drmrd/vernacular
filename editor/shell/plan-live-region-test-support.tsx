// Test-only support. Nothing outside a test imports this.
import type { ReactNode } from 'react'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { ToolFeedbackProvider } from '../tools/tool-feedback-provider'

function SpokenByThePlan() {
  const { feedback } = useToolFeedback()
  return (
    <div role="status" aria-label="Plan live region">
      {feedback.announcement ?? feedback.notice}
    </div>
  )
}

/** The feedback of the plan tools around the children, with what its live region would speak. */
export function PlanLiveRegion({ children }: { readonly children: ReactNode }) {
  return (
    <ActiveToolProvider>
      <ToolFeedbackProvider>
        {children}
        <SpokenByThePlan />
      </ToolFeedbackProvider>
    </ActiveToolProvider>
  )
}
