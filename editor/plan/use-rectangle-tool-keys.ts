import type { Point, RoofRectangle } from '../../core'
import { candidateSentence, CANDIDATE_STEP_MM, nudgeCandidate } from './keyboard-candidate'
import { claimKeystroke, keyBelongsElsewhere, useArmedToolKeydown } from './keyboard-guard'
import {
  advanceCorners,
  cornerAtCandidate,
  outlineTo,
  type RectangleCorner,
  type RectangleCorners,
} from './rectangle-corners'

const ENTER_KEY = 'Enter'
const ESCAPE_KEY = 'Escape'

export interface RectangleKeySentences {
  /** What Escape says after it drops a first corner. */
  readonly cleared: string
  /** What a first corner set from the keyboard says. */
  readonly cornerSet: (corner: RectangleCorner) => string
}

export interface RectangleKeyActions {
  /** Whether these keys answer: a tool with more than one shape has its own keys for each. */
  readonly armed: boolean
  /** What the tool says after the keys that change its corners. */
  readonly sentences: RectangleKeySentences
  /** The active floor, or null with none: a drawn shape needs an active floor to stand on. */
  readonly floorId: string | null
  /** The corner a point sets, snapped as a press at that point would be. */
  readonly snap: (point: Point) => RectangleCorner
  /** Places the shape on the rectangle the two corners span, on the floor. */
  readonly place: (rectangle: RoofRectangle, floorId: string) => void
  /** What Enter does with no active floor, when the tool has something to say there. */
  readonly noFloor?: () => void
}

/** Escape with a first corner drops it and claims the key, so the tool stays armed. */
function dropOnEscape(
  corners: RectangleCorners,
  event: KeyboardEvent,
  actions: RectangleKeyActions,
): void {
  if (corners.first() === undefined) return
  corners.drop({ announcement: actions.sentences.cleared })
  claimKeystroke(event)
}

/** Enter sets the first corner at the candidate, or places the shape on the second; a held Enter does it once. */
function setCorner(
  event: KeyboardEvent,
  corners: RectangleCorners,
  actions: RectangleKeyActions,
): void {
  const { floorId, sentences } = actions
  if (floorId === null) {
    if (!event.repeat) actions.noFloor?.()
    return
  }
  event.preventDefault()
  if (event.repeat) return
  const corner = cornerAtCandidate(corners, actions.snap)
  corners.setCandidateCorner(corner)
  const rectangle = advanceCorners(corners, corner)
  if (rectangle === undefined) corners.show({ announcement: sentences.cornerSet(corner) })
  else actions.place(rectangle, floorId)
}

/** An arrow key moves the candidate one step and, after the first corner, the outline with it. */
function moveCandidate(
  event: KeyboardEvent,
  corners: RectangleCorners,
  actions: RectangleKeyActions,
): void {
  const next = nudgeCandidate(corners.candidate(), event.key, CANDIDATE_STEP_MM)
  if (next === null) return
  event.preventDefault()
  corners.setCandidate(next)
  const outline = outlineTo(corners, actions.snap(next))
  corners.show({ announcement: candidateSentence(next), ...(outline ? { outline } : {}) })
}

/** The arrow keys, Enter, and Escape of a tool while it draws a rectangle by two corners. */
export function useRectangleToolKeys(
  corners: RectangleCorners,
  actions: RectangleKeyActions,
): void {
  useArmedToolKeydown(actions.armed, (event) => {
    if (keyBelongsElsewhere(event)) return
    if (event.key === ESCAPE_KEY) dropOnEscape(corners, event, actions)
    else if (event.key === ENTER_KEY) setCorner(event, corners, actions)
    else moveCandidate(event, corners, actions)
  })
}
