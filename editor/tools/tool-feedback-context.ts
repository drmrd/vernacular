import { createContext, useContext } from 'react'
import type { GhostPrism, Point } from '../../core'
import type { ToolId } from './tool-types'

export interface GhostShape {
  readonly points: readonly Point[]
  /** A polygon when true, a polyline when false. */
  readonly closed: boolean
}

/** What a placement would add, shown faintly: plan shapes for the plan, prisms for the 3D pane. */
export interface ToolGhost {
  readonly shapes: readonly GhostShape[]
  readonly prisms: readonly GhostPrism[]
  /** False while the ghost floats at the pointer, away from every place it could go. */
  readonly snapped: boolean
}

export interface ToolFeedback {
  /** Closed outline of the shape in progress, in plan millimeters. */
  readonly outline?: readonly Point[]
  /** Segments the tool marks on the plan, in plan millimeters. */
  readonly marks?: readonly (readonly [Point, Point])[]
  /** Where the keyboard would set the next point. */
  readonly candidate?: Point
  /** A refusal shown over the plan and spoken in the live region. */
  readonly notice?: string
  /** One sentence for the plan's live region. */
  readonly announcement?: string
  /** An announcement that the next pointer move retires. */
  readonly transient?: boolean
  /** What the armed placement would add at the pointer. */
  readonly ghost?: ToolGhost
}

export interface ToolFeedbackValue {
  readonly feedback: ToolFeedback
  /** Counts the calls to `show`, so the same sentence shown twice is spoken twice. */
  readonly attempt: number
  /**
   * Replaces the feedback with the object passed, kept by identity, which a tool may compare
   * against. Each call raises `attempt` and remounts the live-region carrier, so a tool passes a
   * notice or announcement only when it is new, not on every pointer move.
   */
  readonly show: (feedback: ToolFeedback) => void
  /**
   * Replaces the feedback without raising `attempt`, so a sentence that the live region holds
   * already is not spoken again, also when a change to the session has just emptied the feedback.
   */
  readonly showOnce: (feedback: ToolFeedback) => void
  /**
   * Moves the outline, the candidate, or both, and keeps the rest of the feedback, the notice and
   * announcement included. It does not raise `attempt`, so a pointer move follows the shape without
   * speaking again.
   */
  readonly moveOutline: (outline: readonly Point[] | undefined, candidate?: Point) => void
  /** Takes the outline away and keeps the rest of the feedback, without speaking again. */
  readonly removeOutline: () => void
  /**
   * Replaces the ghost, removing it when given undefined, and the candidate and the marks when given
   * them. It keeps the rest of the feedback and does not raise `attempt`, as `moveOutline` does not.
   */
  readonly moveGhost: (
    ghost: ToolGhost | undefined,
    candidate?: Point,
    marks?: ToolFeedback['marks'],
  ) => void
  /** Empties the feedback, outline and candidate included. */
  readonly clear: () => void
}

// A bare plan render (a story or an isolated test) has no provider: it shows nothing and a tool's
// calls do nothing, so only the editor shell carries feedback.
const FALLBACK_VALUE: ToolFeedbackValue = {
  feedback: {},
  attempt: 0,
  show: () => {},
  showOnce: () => {},
  moveOutline: () => {},
  removeOutline: () => {},
  moveGhost: () => {},
  clear: () => {},
}

export const ToolFeedbackContext = createContext<ToolFeedbackValue | null>(null)

/**
 * Returns to Select and shows the feedback there. A tool that ends calls this and not `setTool` and
 * `show`, because the change of tool empties what `show` was given.
 */
export type ReturnToSelect = (feedback: ToolFeedback) => void

export const ReturnToSelectContext = createContext<ReturnToSelect | null>(null)

const STAY_ARMED: ReturnToSelect = () => {}

/** Outside a provider the function does nothing, so the armed tool stays armed. */
export function useReturnToSelect(): ReturnToSelect {
  return useContext(ReturnToSelectContext) ?? STAY_ARMED
}

/** Arms the tool and shows the feedback there, in one update, so the change of tool keeps it. */
export type ArmTool = (tool: ToolId, feedback: ToolFeedback) => void

export const ArmToolContext = createContext<ArmTool | null>(null)

const ARM_NOTHING: ArmTool = () => {}

/** Outside a provider the function does nothing. */
export function useArmTool(): ArmTool {
  return useContext(ArmToolContext) ?? ARM_NOTHING
}

/** Outside a provider: empty feedback and functions that do nothing. */
export function useToolFeedback(): ToolFeedbackValue {
  return useContext(ToolFeedbackContext) ?? FALLBACK_VALUE
}
