import {
  addPorch,
  pointsCoincide,
  porchPlacement,
  PORCH_KIND_ID,
  roofRectangleCorners,
  type RoofRectangle,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import {
  advanceCorners,
  outlineTo,
  type RectangleCorner,
  type RectangleCorners,
} from '../../plan/rectangle-corners'
import { useCornerPointer } from '../../plan/use-corner-pointer'
import { useCornerSnap, useRectangleCorners } from '../../plan/use-rectangle-corners'
import { useRectangleToolKeys } from '../../plan/use-rectangle-tool-keys'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import {
  PORCH_CORNER_CLEARED_SENTENCE,
  PORCH_PLACED_SENTENCE,
  porchCornerSetSentence,
  porchRefusalSentence,
} from './porch-tool-messages'

const PORCH_KEYS = {
  armed: true,
  sentences: { cleared: PORCH_CORNER_CLEARED_SENTENCE, cornerSet: porchCornerSetSentence },
}

/** The reason a porch cannot be drawn with no active floor, for a press and for Enter alike. */
function showNoFloorNotice(corners: RectangleCorners): void {
  corners.show({ notice: porchRefusalSentence('no-floor') })
}

/** Two primary presses, or two Enters at the keyboard candidate, draw a porch on their rectangle, with corners that snap to wall faces. */
export function usePorchTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const snapCorner = useCornerSnap(floorId)
  const corners = useRectangleCorners(floorId)

  function placePorch(rectangle: RoofRectangle, targetFloorId: string): void {
    if (pointsCoincide(rectangle.first, rectangle.second)) return corners.moveOutline([])
    const outline = roofRectangleCorners(rectangle)
    const placement = porchPlacement(session.getProject(), targetFloorId, outline)
    if ('refusal' in placement) {
      corners.show({ notice: porchRefusalSentence(placement.refusal), outline })
      return
    }
    session.dispatch(addPorch(targetFloorId, placement.porch))
    selection.setSelection([{ kind: PORCH_KIND_ID, id: placement.porch.id }])
    corners.drop({ announcement: PORCH_PLACED_SENTENCE, transient: true })
  }

  useRectangleToolKeys(corners, {
    ...PORCH_KEYS,
    floorId,
    snap: snapCorner,
    place: placePorch,
    noFloor: () => showNoFloorNotice(corners),
  })

  function pressCorner(corner: RectangleCorner): void {
    if (floorId === null) return showNoFloorNotice(corners)
    const rectangle = advanceCorners(corners, corner)
    if (rectangle === undefined) corners.show({ announcement: porchCornerSetSentence(corner) })
    else placePorch(rectangle, floorId)
  }

  return useCornerPointer(corners, {
    snap: snapCorner,
    press: pressCorner,
    outlineTo: (corner) => outlineTo(corners, corner),
  })
}
