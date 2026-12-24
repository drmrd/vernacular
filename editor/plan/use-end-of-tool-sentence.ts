import { useEffect, useRef } from 'react'
import { useEditorSession, useSelection } from '../../bridge'
import { DEFAULT_TOOL, useActiveTool } from '../tools/active-tool-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { useOptionalViewMode } from '../viewport/view-mode'
import { toolFeedbackSpeech } from '../tools/tool-feedback-speech'

/**
 * Ends a tool sentence that stands under Select as soon as the selection or the project changes, so
 * the live region says what the user does next. A change of view mode ends it too, or the view that
 * comes back would say it again; it stands while the view stays, the 3D-only view included, where
 * the 3D pane says it. An armed tool keeps its own sentences, and a pointer move ends none.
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
  const mode = useOptionalViewMode()?.mode
  const shownMode = useRef(mode)
  const standsUnderSelect = tool === DEFAULT_TOOL && toolFeedbackSpeech(feedback) !== ''
  useEffect(() => {
    if (shownMode.current === mode) return
    shownMode.current = mode
    if (standsUnderSelect) clear()
  }, [standsUnderSelect, mode, clear])
  useEffect(() => {
    if (!standsUnderSelect) return undefined
    const stopListening = [session.subscribe(clear), selection.subscribe(clear)]
    return () => {
      for (const stop of stopListening) stop()
    }
  }, [standsUnderSelect, session, selection, clear])
}
