import type { PointerEvent } from 'react'
import type { Point } from '../../core'
import type { ToolPointerHandlers } from '../tools/tool-entry'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { eventToWorld, PRIMARY_BUTTON } from './plan-pointer'
import type { RectangleCorner, RectangleCorners } from './rectangle-corners'
import { useViewport } from './viewport-context'

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

export interface CornerPointerActions {
  /** The corner a point sets, snapped. */
  readonly snap: (raw: Point) => RectangleCorner
  /** Sets the corner that a primary press is on. */
  readonly press: (corner: RectangleCorner) => void
  /** The outline from the corners set to this one, or undefined before the first corner exists. */
  readonly outlineTo: (corner: RectangleCorner) => readonly Point[] | undefined
}

/**
 * The pointer of a tool that draws by corners. A press and a move both rest the candidate on the
 * snapped corner under the pointer, so the outline ends where Enter sets the next corner. An event
 * with the pointer where it was is no move, and the candidate stays where an arrow key took it.
 */
export function useCornerPointer(
  corners: RectangleCorners,
  { snap, press, outlineTo }: CornerPointerActions,
): ToolPointerHandlers {
  const { viewport } = useViewport()
  const { feedback } = useToolFeedback()
  const cornerAt = (event: PlanPointerEvent) => snap(eventToWorld(event, viewport))
  const movedTo = (event: PlanPointerEvent) =>
    corners.pointerMovedTo({ x: event.clientX, y: event.clientY })

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON) return
    movedTo(event)
    const corner = cornerAt(event)
    corners.setCandidateCorner(corner)
    press(corner)
  }

  function onPointerMove(event: PlanPointerEvent): void {
    if (!movedTo(event)) return
    const corner = cornerAt(event)
    corners.followPointer(corner)
    // Two pointer moves before a re-render can both clear; the second empty show speaks nothing.
    if (feedback.transient) corners.show({})
    corners.moveOutline(outlineTo(corner))
  }

  return { onPointerDown, onPointerMove }
}
