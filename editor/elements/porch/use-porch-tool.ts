import type { PointerEvent } from 'react'
import {
  addPorch,
  porchPlacement,
  PORCH_KIND_ID,
  roofRectangleCorners,
  type RoofRectangle,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { advanceCorners, outlineTo, type RectangleCorners } from '../../plan/rectangle-corners'
import { useCornerSnap, useRectangleCorners } from '../../plan/use-rectangle-corners'
import { useRectangleToolKeys } from '../../plan/use-rectangle-tool-keys'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { PORCH_CORNER_CLEARED_SENTENCE, porchRefusalSentence } from './porch-tool-messages'

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

const PORCH_KEYS = { sentences: { cleared: PORCH_CORNER_CLEARED_SENTENCE } }

/** The reason a porch cannot be drawn with no active floor, for a press and for Enter alike. */
function showNoFloorNotice(corners: RectangleCorners): void {
  corners.show({ notice: porchRefusalSentence('no-floor') })
}

/** Two primary presses, or two Enters at the keyboard candidate, draw a porch on their rectangle, with corners that snap to wall faces. */
export function usePorchTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const { moveOutline } = useToolFeedback()
  const { viewport } = useViewport()
  const snapCorner = useCornerSnap(floorId)
  const corners = useRectangleCorners(floorId)
  const cornerAt = (event: PlanPointerEvent) => snapCorner(eventToWorld(event, viewport))

  function placePorch(rectangle: RoofRectangle, targetFloorId: string): void {
    const outline = roofRectangleCorners(rectangle)
    const placement = porchPlacement(session.getProject(), targetFloorId, outline)
    if ('refusal' in placement) {
      corners.drop({ notice: porchRefusalSentence(placement.refusal) })
      return
    }
    session.dispatch(addPorch(targetFloorId, placement.porch))
    selection.setSelection([{ kind: PORCH_KIND_ID, id: placement.porch.id }])
    corners.drop()
  }

  useRectangleToolKeys(corners, {
    ...PORCH_KEYS,
    floorId,
    snap: snapCorner,
    place: placePorch,
    noFloor: () => showNoFloorNotice(corners),
  })

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON) return
    if (floorId === null) return showNoFloorNotice(corners)
    const rectangle = advanceCorners(corners, cornerAt(event))
    if (rectangle === undefined) corners.show({})
    else placePorch(rectangle, floorId)
  }

  function onPointerMove(event: PlanPointerEvent): void {
    const outline = outlineTo(corners, cornerAt(event))
    if (outline !== undefined) moveOutline(outline)
  }

  return { onPointerDown, onPointerMove }
}
