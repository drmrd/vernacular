import { candidateSentence, CANDIDATE_STEP_MM, nudgeCandidate } from '../../plan/keyboard-candidate'
import { claimKeystroke, keyBelongsElsewhere, useArmedToolKeydown } from '../../plan/keyboard-guard'
import {
  cornerAtCandidate,
  type RectangleCorner,
  type RectangleCorners,
} from '../../plan/rectangle-corners'
import type { RectangleKeyActions } from '../../plan/use-rectangle-tool-keys'
import { previewOutline } from './roof-outline-corners'
import {
  CORNER_CLEARED_SENTENCE,
  CORNER_REMOVED_SENTENCE,
  cornerSetSentence,
} from './roof-tool-messages'

const ENTER_KEY = 'Enter'
const ESCAPE_KEY = 'Escape'
const BACKSPACE_KEY = 'Backspace'

/**
 * How near the last or first corner Enter closes the outline after an arrow key, whatever the zoom:
 * three quarters of `CANDIDATE_STEP_MM`. A candidate a full step from a corner adds a corner; one
 * at the corner, or at a pointer corner between grid points, closes. On a slanted wall face a step
 * can slide the snapped corner only about 71 mm, so there too the outline closes.
 */
const KEYBOARD_CLOSE_DISTANCE_MM = 75

export interface RoofOutlineKeyActions extends Pick<
  RectangleKeyActions,
  'armed' | 'floorId' | 'snap' | 'noFloor'
> {
  /** Adds the corner and returns true, or closes the outline when it lies within the distance. */
  readonly setCorner: (corner: RectangleCorner, floorId: string, closeDistanceMm: number) => boolean
  /** How near the last or first corner a press closes the outline, and Enter after a pointer move. */
  readonly pointerCloseDistanceMm: number
}

/** Says the sentence and draws the outline so far, through the corners to the candidate. */
function showOutline(
  corners: RectangleCorners,
  actions: RoofOutlineKeyActions,
  announcement: string,
): void {
  const outline = previewOutline(corners.all(), cornerAtCandidate(corners, actions.snap).point)
  corners.show({ announcement, ...(outline ? { outline } : {}) })
}

/** Escape with corners set clears them and claims the key, so the tool stays armed. */
function clearCorners(event: KeyboardEvent, corners: RectangleCorners): void {
  if (corners.all().length === 0) return
  corners.drop({ announcement: CORNER_CLEARED_SENTENCE })
  claimKeystroke(event)
}

/** Backspace with corners set removes the last one and claims the key. */
function removeLastCorner(
  event: KeyboardEvent,
  corners: RectangleCorners,
  actions: RoofOutlineKeyActions,
): void {
  if (corners.all().length === 0) return
  event.preventDefault()
  corners.removeLast()
  showOutline(corners, actions, CORNER_REMOVED_SENTENCE)
  claimKeystroke(event)
}

/** Enter sets a corner at the candidate, or closes the outline there. */
function setCornerAtCandidate(
  event: KeyboardEvent,
  corners: RectangleCorners,
  actions: RoofOutlineKeyActions,
): void {
  const { floorId } = actions
  if (floorId === null) {
    if (!event.repeat) actions.noFloor?.()
    return
  }
  event.preventDefault()
  if (event.repeat) return
  const corner = cornerAtCandidate(corners, actions.snap)
  const closeDistanceMm = corners.candidateFollowsPointer()
    ? actions.pointerCloseDistanceMm
    : KEYBOARD_CLOSE_DISTANCE_MM
  if (actions.setCorner(corner, floorId, closeDistanceMm))
    showOutline(corners, actions, cornerSetSentence(corner))
}

/** An arrow key moves the candidate one step and the end of the outline with it. */
function moveCandidate(
  event: KeyboardEvent,
  corners: RectangleCorners,
  actions: RoofOutlineKeyActions,
): void {
  const next = nudgeCandidate(corners.candidate(), event.key, CANDIDATE_STEP_MM)
  if (next === null) return
  event.preventDefault()
  corners.setCandidate(next)
  showOutline(corners, actions, candidateSentence(next))
}

/** The arrow keys, Enter, Backspace, and Escape of the Roof tool while it draws by corners. */
export function useRoofOutlineKeys(
  corners: RectangleCorners,
  actions: RoofOutlineKeyActions,
): void {
  useArmedToolKeydown(actions.armed, (event) => {
    if (keyBelongsElsewhere(event)) return
    if (event.key === ESCAPE_KEY) clearCorners(event, corners)
    else if (event.key === BACKSPACE_KEY) removeLastCorner(event, corners, actions)
    else if (event.key === ENTER_KEY) setCornerAtCandidate(event, corners, actions)
    else moveCandidate(event, corners, actions)
  })
}
