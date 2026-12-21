import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { Point } from '../../core'
import { DEFAULT_TOOL, useActiveTool } from './active-tool-context'
import {
  ReturnToSelectContext,
  ToolFeedbackContext,
  type ToolFeedback,
  type ToolFeedbackValue,
} from './tool-feedback-context'

interface FeedbackState {
  readonly feedback: ToolFeedback
  readonly attempt: number
}

/** The feedback with the outline and candidate moved, where a `null` outline takes it away. */
function withOutlineMoved(
  feedback: ToolFeedback,
  outline: readonly Point[] | null | undefined,
  candidate: Point | undefined,
): ToolFeedback {
  const { outline: shownOutline, ...withoutOutline } = feedback
  const movedOutline = outline === null ? undefined : (outline ?? shownOutline)
  return {
    ...withoutOutline,
    ...(movedOutline ? { outline: movedOutline } : {}),
    ...(candidate ? { candidate } : {}),
  }
}

/**
 * Holds what the active tool shows on the plan. A change of tool empties it, unless the tool
 * returned to Select with feedback of its own.
 */
export function ToolFeedbackProvider({ children }: { readonly children: ReactNode }) {
  const { tool, setTool } = useActiveTool()
  const [state, setState] = useState<FeedbackState>({ feedback: {}, attempt: 0 })
  const [feedbackTool, setFeedbackTool] = useState(tool)
  if (feedbackTool !== tool) {
    setFeedbackTool(tool)
    setState((current) => ({ ...current, feedback: {} }))
  }
  const show = useCallback((feedback: ToolFeedback) => {
    setState((current) => ({ feedback, attempt: current.attempt + 1 }))
  }, [])
  const moveOutline = useCallback<ToolFeedbackValue['moveOutline']>((outline, candidate) => {
    setState((current) => ({
      ...current,
      feedback: withOutlineMoved(current.feedback, outline, candidate),
    }))
  }, [])
  const clear = useCallback(() => {
    setState((current) => ({ ...current, feedback: {} }))
  }, [])
  const returnToSelect = useCallback(
    (feedback: ToolFeedback) => {
      setTool(DEFAULT_TOOL)
      // The tool is recorded in the same batch, so the change does not empty the new feedback.
      setFeedbackTool(DEFAULT_TOOL)
      show(feedback)
    },
    [setTool, show],
  )
  const value = useMemo(
    () => ({ ...state, show, moveOutline, clear }),
    [state, show, moveOutline, clear],
  )
  return (
    <ReturnToSelectContext.Provider value={returnToSelect}>
      <ToolFeedbackContext.Provider value={value}>{children}</ToolFeedbackContext.Provider>
    </ReturnToSelectContext.Provider>
  )
}
