import {
  addPorch,
  porchPlacement,
  PORCH_KIND_ID,
  roofRectangleCorners,
  type RoofRectangle,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import type { PlacementResult } from '../../plan/rectangle-corners'
import { useRectangleCorners } from '../../plan/use-rectangle-corners'
import { useRectangleTool } from '../../plan/use-rectangle-tool'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import {
  PORCH_CORNER_CLEARED_SENTENCE,
  PORCH_PLACED_SENTENCE,
  porchCornerSetSentence,
  porchRefusalSentence,
} from './porch-tool-messages'

const PORCH_SENTENCES = {
  noFloor: porchRefusalSentence('no-floor'),
  cornerSet: porchCornerSetSentence,
  cleared: PORCH_CORNER_CLEARED_SENTENCE,
}

/** Two primary presses, or two Enters at the candidate, draw a porch on their rectangle, with corners that snap to wall faces. */
export function usePorchTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const corners = useRectangleCorners(floorId)

  function place(rectangle: RoofRectangle, targetFloorId: string): PlacementResult {
    const outline = roofRectangleCorners(rectangle)
    const placement = porchPlacement(session.getProject(), targetFloorId, outline)
    if ('refusal' in placement) return { refusal: porchRefusalSentence(placement.refusal) }
    session.dispatch(addPorch(targetFloorId, placement.porch))
    selection.setSelection([{ kind: PORCH_KIND_ID, id: placement.porch.id }])
    return { placed: PORCH_PLACED_SENTENCE }
  }

  return useRectangleTool(corners, { armed: true, floorId, sentences: PORCH_SENTENCES, place })
}
