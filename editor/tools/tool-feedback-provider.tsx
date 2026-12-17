import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { Point } from '../../core'
import { useActiveTool } from './active-tool-context'
import { ToolFeedbackContext, type ToolFeedback } from './tool-feedback-context'

interface FeedbackState {
  readonly feedback: ToolFeedback
  readonly attempt: number
}

/** Holds what the active tool shows on the plan; a change of tool empties it. */
export function ToolFeedbackProvider({ children }: { readonly children: ReactNode }) {
  const { tool } = useActiveTool()
  const [state, setState] = useState<FeedbackState>({ feedback: {}, attempt: 0 })
  const [feedbackTool, setFeedbackTool] = useState(tool)
  if (feedbackTool !== tool) {
    setFeedbackTool(tool)
    setState((current) => ({ ...current, feedback: {} }))
  }
  const show = useCallback((feedback: ToolFeedback) => {
    setState((current) => ({ feedback, attempt: current.attempt + 1 }))
  }, [])
  const moveOutline = useCallback((outline: readonly Point[]) => {
    setState((current) => ({ ...current, feedback: { ...current.feedback, outline } }))
  }, [])
  const clear = useCallback(() => {
    setState((current) => ({ ...current, feedback: {} }))
  }, [])
  const value = useMemo(
    () => ({ ...state, show, moveOutline, clear }),
    [state, show, moveOutline, clear],
  )
  return <ToolFeedbackContext.Provider value={value}>{children}</ToolFeedbackContext.Provider>
}
