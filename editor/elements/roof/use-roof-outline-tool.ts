import { useSelection } from '../../../bridge'
import { keyBelongsElsewhere, useArmedToolKeydown } from '../../plan/keyboard-guard'
import {
  cornerAtCandidate,
  sayWithOutline,
  showPlacement,
  type OutlineCorner,
  type OutlineCorners,
} from '../../plan/outline-corners'
import { useClaimBackspaceWhile } from '../../plan/use-claim-backspace-while'
import { useCornerToolKeys } from '../../plan/use-corner-tool-keys'
import { useCornerToolPointer } from '../../plan/use-corner-tool-pointer'
import { useCornerSnap } from '../../plan/use-outline-corners'
import { useSnapRadiusMm } from '../../plan/use-snap-radius'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { closingCorner, previewOutline } from './roof-outline-corners'
import { outlineRoofRequest } from './roof-request'
import {
  CORNER_CLEARED_SENTENCE,
  CORNER_REMOVED_SENTENCE,
  cornerSetSentence,
  NO_FLOOR_SENTENCE,
} from './roof-tool-messages'
import type { PlaceBuiltRoof } from './use-place-built-roof'

const BACKSPACE_KEY = 'Backspace'

/**
 * How near the last or first corner Enter closes the outline after an arrow key, whatever the zoom:
 * three quarters of `CANDIDATE_STEP_MM`. A candidate a full step from a corner adds a corner; one
 * at the corner, or at a pointer corner between grid points, closes. On a slanted wall face a step
 * can slide the snapped corner only about 71 mm, so there too the outline closes.
 */
const KEYBOARD_CLOSE_DISTANCE_MM = 75

export interface RoofOutlineToolOptions {
  readonly armed: boolean
  readonly floorId: string | null
  readonly placeBuiltRoof: PlaceBuiltRoof
}

/** Backspace with corners set removes the last one, draws what is left, and keeps the selection. */
function useRemoveLastCorner(
  corners: OutlineCorners,
  { armed, showCorners }: { armed: boolean; showCorners: (sentence: string) => void },
): void {
  useClaimBackspaceWhile(armed, () => corners.first() !== undefined)
  useArmedToolKeydown(armed, (event) => {
    if (event.key !== BACKSPACE_KEY || keyBelongsElsewhere(event)) return
    if (corners.first() === undefined) return
    event.preventDefault()
    corners.removeLast()
    showCorners(CORNER_REMOVED_SENTENCE)
  })
}

/**
 * The Roof tool while it draws an outline by its corners. A press or Enter adds a corner, or closes
 * the outline when it lies near the first or the last one. Adding a corner clears the selection, so
 * Backspace removes corners and never the roof the tool just placed and selected.
 */
export function useRoofOutlineTool(
  corners: OutlineCorners,
  { armed, floorId, placeBuiltRoof }: RoofOutlineToolOptions,
): ToolPointerHandlers {
  const selection = useSelection()
  const snap = useCornerSnap(floorId)
  const snapRadiusMm = useSnapRadiusMm()
  const outlineTo = (corner: OutlineCorner) => previewOutline(corners.all(), corner.point)
  const showCorners = (sentence: string) =>
    sayWithOutline(corners, sentence, outlineTo(cornerAtCandidate(corners, snap)))

  function setCorner(corner: OutlineCorner): void {
    if (floorId === null) return corners.show({ notice: NO_FLOOR_SENTENCE })
    const reachMm = corners.candidateFollowsPointer() ? snapRadiusMm : KEYBOARD_CLOSE_DISTANCE_MM
    const closing = closingCorner(corners.all(), corner.point, reachMm)
    corners.setCandidateCorner(closing ?? corner)
    if (closing !== undefined) return closeOutline(closing, floorId)
    corners.add(corner)
    selection.clear()
    showCorners(cornerSetSentence(corner))
  }

  function closeOutline(closing: OutlineCorner, targetFloorId: string): void {
    const request = outlineRoofRequest(corners.all().map(({ point }) => point))
    showPlacement(corners, placeBuiltRoof(request, targetFloorId), outlineTo(closing))
  }

  const keys = { armed, floorId, snap, setCorner, outlineTo }
  useCornerToolKeys(corners, { ...keys, clearedSentence: CORNER_CLEARED_SENTENCE })
  useRemoveLastCorner(corners, { armed, showCorners })
  return useCornerToolPointer(corners, keys)
}
