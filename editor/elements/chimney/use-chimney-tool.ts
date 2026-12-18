import type { PointerEvent } from 'react'
import { addChimney, chimneyPlacement, CHIMNEY_KIND_ID, type Point } from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { OCCUPIED_SENTENCE } from './chimney-tool-messages'

/** One primary press places a default stack at the pointer on the active floor and selects it. */
export function useChimneyTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const { show } = useToolFeedback()
  const { viewport } = useViewport()

  function placeAt(point: Point): void {
    if (floorId === null) return
    const placement = chimneyPlacement(session.getProject(), floorId, point)
    if ('refusal' in placement) {
      if (placement.refusal === 'occupied') show({ notice: OCCUPIED_SENTENCE })
      return
    }
    session.dispatch(addChimney(placement.chimney))
    selection.setSelection([{ kind: CHIMNEY_KIND_ID, id: placement.chimney.id }])
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>): void {
    if (event.button !== PRIMARY_BUTTON) return
    placeAt(eventToWorld(event, viewport))
  }

  return { onPointerDown }
}
