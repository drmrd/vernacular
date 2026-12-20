import type { PointerEvent } from 'react'
import type { ToolPointerHandlers } from '../tools/tool-entry'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { eventToWorld, PRIMARY_BUTTON } from './plan-pointer'
import type { OutlineCorners } from './outline-corners'
import type { CornerToolActions } from './use-corner-tool-keys'
import { useViewport } from './viewport-context'

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

/**
 * The pointer of a tool that draws by corners. A press and a move both rest the candidate on the
 * snapped corner under the pointer, so the outline ends where Enter sets the next corner. An event
 * with the pointer where it was is no move, and the candidate stays where an arrow key took it.
 */
export function useCornerToolPointer(
  corners: OutlineCorners,
  { snap, setCorner, outlineTo }: Pick<CornerToolActions, 'snap' | 'setCorner' | 'outlineTo'>,
): ToolPointerHandlers {
  const { viewport } = useViewport()
  const { feedback } = useToolFeedback()
  const cornerAt = (event: PlanPointerEvent) => snap(eventToWorld(event, viewport))
  const recordPointer = (event: PlanPointerEvent) =>
    corners.recordPointerAt({ x: event.clientX, y: event.clientY })

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON) return
    recordPointer(event)
    const corner = cornerAt(event)
    corners.followPointer(corner)
    setCorner(corner)
  }

  function onPointerMove(event: PlanPointerEvent): void {
    const moved = recordPointer(event)
    if (!moved) return
    const corner = cornerAt(event)
    corners.followPointer(corner)
    // Two pointer moves before a re-render can both clear; the second empty show speaks nothing.
    if (feedback.transient) corners.show({})
    corners.moveOutline(outlineTo(corner))
  }

  return { onPointerDown, onPointerMove }
}
