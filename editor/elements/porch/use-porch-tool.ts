import {
  addPorch,
  porchPlacement,
  PORCH_KIND_ID,
  roofRectangleCorners,
  type PorchPlacement,
  type RoofRectangle,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import type { PlacementResult } from '../../plan/outline-corners'
import { useOutlineCorners } from '../../plan/use-outline-corners'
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

/**
 * Two primary presses, or two Enters at the candidate, draw a porch on their rectangle, with corners
 * that snap to wall faces. The house is cut out of the rectangle, and the outline on the plan is that
 * of the porch that a second press would place.
 */
export function usePorchTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const corners = useOutlineCorners(floorId)

  function placementOn(rectangle: RoofRectangle, targetFloorId: string): PorchPlacement {
    return porchPlacement(session.getProject(), targetFloorId, roofRectangleCorners(rectangle))
  }

  function outlineOf(rectangle: RoofRectangle, targetFloorId: string) {
    const placement = placementOn(rectangle, targetFloorId)
    return 'porch' in placement ? placement.porch.outline.map(({ start }) => start) : undefined
  }

  function place(rectangle: RoofRectangle, targetFloorId: string): PlacementResult {
    const placement = placementOn(rectangle, targetFloorId)
    if ('refusal' in placement) return { refusal: porchRefusalSentence(placement.refusal) }
    const outcome = session.dispatch(addPorch(targetFloorId, placement.porch))
    if (outcome.status === 'rejected') return { refusal: outcome.rejection.message }
    selection.setSelection([{ kind: PORCH_KIND_ID, id: placement.porch.id }])
    return { placed: PORCH_PLACED_SENTENCE }
  }

  return useRectangleTool(corners, {
    armed: true,
    floorId,
    sentences: PORCH_SENTENCES,
    place,
    outlineOf,
  })
}
