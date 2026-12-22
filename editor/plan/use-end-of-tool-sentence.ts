import { useEffect } from 'react'
import { useEditorSession, useSelection } from '../../bridge'
import { DEFAULT_TOOL, useActiveTool } from '../tools/active-tool-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { usePlanShown } from '../viewport/view-mode'
import { toolFeedbackSpeech } from '../tools/tool-feedback-speech'

/**
 * Ends a tool sentence that stands under Select as soon as the selection or the project changes, so
 * the live region says what the user does next. A hidden plan ends it too, or the plan would say it
 * again when it comes back. An armed tool keeps its own sentences, and a pointer move ends none.
 *
 * Both stores call their listeners inside the change, so an edit that speaks makes its change first
 * and calls `show` after it: the change ends the sentence before, and the new one stands. The
 * feedback is emptied, not hidden, so an ended sentence cannot come back. Mount this outside the
 * plan, because a change made while no plan is mounted ends the sentence too.
 */
export function useEndOfToolSentence(): void {
  const { tool } = useActiveTool()
  const { feedback, clear } = useToolFeedback()
  const session = useEditorSession()
  const selection = useSelection()
  const planShown = usePlanShown()
  const standsUnderSelect = tool === DEFAULT_TOOL && toolFeedbackSpeech(feedback) !== ''
  useEffect(() => {
    if (standsUnderSelect && !planShown) clear()
  }, [standsUnderSelect, planShown, clear])
  useEffect(() => {
    if (!standsUnderSelect) return undefined
    const stopListening = [session.subscribe(clear), selection.subscribe(clear)]
    return () => {
      for (const stop of stopListening) stop()
    }
  }, [standsUnderSelect, session, selection, clear])
}
