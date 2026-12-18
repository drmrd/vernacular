import { useEffect, type PointerEvent } from 'react'
import {
  addChimney,
  chimneyPlacement,
  CHIMNEY_KIND_ID,
  placedChimneyFootprint,
  type Point,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { OCCUPIED_SENTENCE } from './chimney-tool-messages'

const CANDIDATE: Point = { x: 0, y: 0 }

/**
 * One primary press places a default stack at the pointer on the active floor and selects it. The
 * ghost, the outline of the stack a press would place, follows the pointer and returns to the
 * candidate when the pointer leaves the plan.
 */
export function useChimneyTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const { show, moveOutline } = useToolFeedback()
  const { viewport } = useViewport()

  function showGhostAt(point: Point, rest: ToolFeedback = {}): void {
    show({ candidate: CANDIDATE, outline: placedChimneyFootprint(point), ...rest })
  }

  useEffect(() => {
    show({ candidate: CANDIDATE, outline: placedChimneyFootprint(CANDIDATE) })
  }, [show])

  function placeAt(point: Point): void {
    if (floorId === null) return
    const placement = chimneyPlacement(session.getProject(), floorId, point)
    if ('refusal' in placement) {
      if (placement.refusal === 'occupied') showGhostAt(point, { notice: OCCUPIED_SENTENCE })
      return
    }
    showGhostAt(point)
    session.dispatch(addChimney(placement.chimney))
    selection.setSelection([{ kind: CHIMNEY_KIND_ID, id: placement.chimney.id }])
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>): void {
    if (event.button !== PRIMARY_BUTTON) return
    placeAt(eventToWorld(event, viewport))
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>): void {
    moveOutline(placedChimneyFootprint(eventToWorld(event, viewport)))
  }

  function onPointerLeave(): void {
    moveOutline(placedChimneyFootprint(CANDIDATE))
  }

  return { onPointerDown, onPointerMove, onPointerLeave }
}
