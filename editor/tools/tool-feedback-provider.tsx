import {
  useCallback,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import type { Point } from '../../core'
import { DEFAULT_TOOL, useActiveTool } from './active-tool-context'
import {
  ArmToolContext,
  ReturnToSelectContext,
  ToolFeedbackContext,
  type ToolFeedback,
  type ToolGhost,
} from './tool-feedback-context'
import type { ToolId } from './tool-types'

interface FeedbackState {
  readonly feedback: ToolFeedback
  readonly attempt: number
}

function withoutOutline(feedback: ToolFeedback): ToolFeedback {
  const kept = { ...feedback }
  delete kept.outline
  return kept
}

function withGhost(feedback: ToolFeedback, ghost: ToolGhost | undefined): ToolFeedback {
  if (ghost !== undefined) return { ...feedback, ghost }
  const { ghost: removed, ...rest } = feedback
  return removed === undefined ? feedback : rest
}

function useFeedbackMoves(setState: Dispatch<SetStateAction<FeedbackState>>) {
  const moveOutline = useCallback(
    (outline: readonly Point[] | undefined, candidate?: Point) => {
      const moved = { ...(outline ? { outline } : {}), ...(candidate ? { candidate } : {}) }
      setState((current) => ({ ...current, feedback: { ...current.feedback, ...moved } }))
    },
    [setState],
  )
  const removeOutline = useCallback(() => {
    setState((current) => ({ ...current, feedback: withoutOutline(current.feedback) }))
  }, [setState])
  const moveGhost = useCallback(
    (ghost: ToolGhost | undefined, candidate?: Point) => {
      const moved = candidate ? { candidate } : {}
      setState((current) => ({
        ...current,
        feedback: { ...withGhost(current.feedback, ghost), ...moved },
      }))
    },
    [setState],
  )
  const clear = useCallback(() => {
    setState((current) => ({ ...current, feedback: {} }))
  }, [setState])
  return { moveOutline, removeOutline, moveGhost, clear }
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
  const { moveOutline, removeOutline, moveGhost, clear } = useFeedbackMoves(setState)
  const returnToSelect = useCallback(
    (feedback: ToolFeedback) => {
      setTool(DEFAULT_TOOL)
      // The tool is recorded in the same batch, so the change does not empty the new feedback.
      setFeedbackTool(DEFAULT_TOOL)
      show(feedback)
    },
    [setTool, show],
  )
  const armTool = useCallback(
    (armed: ToolId, feedback: ToolFeedback) => {
      setTool(armed)
      setFeedbackTool(armed)
      show(feedback)
    },
    [setTool, show],
  )
  const value = useMemo(
    () => ({ ...state, show, moveOutline, removeOutline, moveGhost, clear }),
    [state, show, moveOutline, removeOutline, moveGhost, clear],
  )
  return (
    <ReturnToSelectContext.Provider value={returnToSelect}>
      <ArmToolContext.Provider value={armTool}>
        <ToolFeedbackContext.Provider value={value}>{children}</ToolFeedbackContext.Provider>
      </ArmToolContext.Provider>
    </ReturnToSelectContext.Provider>
  )
}
