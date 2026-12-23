import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { Point } from '../../core'
import { DEFAULT_TOOL, useActiveTool } from './active-tool-context'
import {
  ReturnToSelectContext,
  ToolFeedbackContext,
  type ToolFeedback,
} from './tool-feedback-context'

interface FeedbackState {
  readonly feedback: ToolFeedback
  readonly attempt: number
}

function withoutOutline(feedback: ToolFeedback): ToolFeedback {
  const kept = { ...feedback }
  delete kept.outline
  return kept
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
  const showOnce = useCallback((feedback: ToolFeedback) => {
    setState((current) => ({ ...current, feedback }))
  }, [])
  const moveOutline = useCallback((outline: readonly Point[] | undefined, candidate?: Point) => {
    const moved = { ...(outline ? { outline } : {}), ...(candidate ? { candidate } : {}) }
    setState((current) => ({ ...current, feedback: { ...current.feedback, ...moved } }))
  }, [])
  const removeOutline = useCallback(() => {
    setState((current) => ({ ...current, feedback: withoutOutline(current.feedback) }))
  }, [])
  const clear = useCallback(() => showOnce({}), [showOnce])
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
    () => ({ ...state, show, showOnce, moveOutline, removeOutline, clear }),
    [state, show, showOnce, moveOutline, removeOutline, clear],
  )
  return (
    <ReturnToSelectContext.Provider value={returnToSelect}>
      <ToolFeedbackContext.Provider value={value}>{children}</ToolFeedbackContext.Provider>
    </ReturnToSelectContext.Provider>
  )
}
