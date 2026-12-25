import type { Point } from '../../core'
import { candidateSentence, CANDIDATE_STEP_MM, nudgeCandidate } from './keyboard-candidate'
import { claimKeystroke, keyBelongsElsewhere, useArmedToolKeydown } from './keyboard-guard'
import {
  cornerAtCandidate,
  sayWithOutline,
  type OutlineCorner,
  type OutlineCorners,
} from './outline-corners'

const ENTER_KEY = 'Enter'
const ESCAPE_KEY = 'Escape'

/** What the keys and the pointer of a tool that draws by corners do with a corner. */
export interface CornerToolActions {
  /** Whether the keys answer: a tool with more than one shape arms one shape at a time. */
  readonly armed: boolean
  /** The active floor, or null with none: a drawn shape needs an active floor to stand on. */
  readonly floorId: string | null
  /** The corner a point sets, snapped to the walls of the floor or to the tool's own outlines. */
  readonly snap: (point: Point) => OutlineCorner
  /** Sets a corner, the same for a primary press and for Enter. */
  readonly setCorner: (corner: OutlineCorner) => void
  /** The outline from the corners set to this one, or undefined before the first corner exists. */
  readonly outlineTo: (corner: OutlineCorner) => readonly Point[] | undefined
  /**
   * What Escape says after it drops the corners set. Absent: Escape is left to the editor, which
   * returns to Select.
   */
  readonly clearedSentence: string | undefined
}

/**
 * Escape with a corner set drops every corner and claims the key, so the tool stays armed, unless
 * the tool ends on Escape.
 */
function dropOnEscape(
  event: KeyboardEvent,
  corners: OutlineCorners,
  { clearedSentence }: CornerToolActions,
): void {
  if (corners.first() === undefined || clearedSentence === undefined) return
  corners.drop({ announcement: clearedSentence })
  claimKeystroke(event)
}

/** Enter sets a corner at the candidate, once for as long as it is held. */
function setCornerAtCandidate(
  event: KeyboardEvent,
  corners: OutlineCorners,
  { floorId, setCorner, snap }: CornerToolActions,
): void {
  if (floorId !== null) event.preventDefault()
  if (!event.repeat) setCorner(cornerAtCandidate(corners, snap))
}

/** An arrow key moves the candidate one step and the end of the outline with it. */
function moveCandidate(
  event: KeyboardEvent,
  corners: OutlineCorners,
  { outlineTo, snap }: CornerToolActions,
): void {
  const next = nudgeCandidate(corners.candidate(), event.key, CANDIDATE_STEP_MM)
  if (next === null) return
  event.preventDefault()
  const corner = snap(next)
  corners.setCandidate(next, corner)
  sayWithOutline(corners, candidateSentence(next), outlineTo(corner))
}

/** The arrow keys, Enter, and Escape of a tool that draws by corners. */
export function useCornerToolKeys(corners: OutlineCorners, actions: CornerToolActions): void {
  useArmedToolKeydown(actions.armed, (event) => {
    if (keyBelongsElsewhere(event)) return
    if (event.key === ESCAPE_KEY) dropOnEscape(event, corners, actions)
    else if (event.key === ENTER_KEY) setCornerAtCandidate(event, corners, actions)
    else moveCandidate(event, corners, actions)
  })
}
