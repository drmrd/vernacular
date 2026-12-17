import type { Point, RoofRectangle } from '../../../core'
import { isActivationPressAlreadyHandled } from '../../plan/activation-keys'
import { CANDIDATE_STEP_MM, nudgeCandidate } from '../../plan/keyboard-candidate'
import {
  buttonOwnsEnter,
  claimKeystroke,
  isTextEntry,
  useArmedToolKeydown,
} from '../../plan/keyboard-guard'
import { advanceCorners, outlineTo, type RoofCorner, type RoofCorners } from './roof-corners'
import { candidateSentence, CORNER_CLEARED_SENTENCE, cornerSetSentence } from './roof-tool-messages'

const ENTER_KEY = 'Enter'
const ESCAPE_KEY = 'Escape'

export interface RoofKeyActions {
  /** The active floor, or null with none: a roof needs an active floor to stand on. */
  readonly floorId: string | null
  /** The corner a point sets, snapped as a press at that point would be. */
  readonly snap: (point: Point) => RoofCorner
  /** Places the roof on the rectangle the two corners span, on the floor. */
  readonly place: (rectangle: RoofRectangle, floorId: string) => void
}

/** A field, a button's own Enter, and a press a proxy already handled keep the key from the tool. */
function keyBelongsElsewhere(event: KeyboardEvent): boolean {
  return (
    isTextEntry(event.target) ||
    buttonOwnsEnter(event.target, event.key) ||
    isActivationPressAlreadyHandled(event)
  )
}

/** Escape with a first corner drops it and claims the key, so the tool stays armed. */
function dropOnEscape(corners: RoofCorners, event: KeyboardEvent): void {
  if (corners.first() === undefined) return
  corners.drop({ announcement: CORNER_CLEARED_SENTENCE })
  claimKeystroke(event)
}

/** Enter sets the first corner at the candidate, or places the roof on the second. */
function setCorner(event: KeyboardEvent, corners: RoofCorners, actions: RoofKeyActions): void {
  const { floorId } = actions
  if (floorId === null) return
  event.preventDefault()
  const corner = actions.snap(corners.candidate())
  const rectangle = advanceCorners(corners, corner)
  if (rectangle === undefined) corners.show({ announcement: cornerSetSentence(corner) })
  else actions.place(rectangle, floorId)
}

/** An arrow key moves the candidate one step and, after the first corner, the outline with it. */
function moveCandidate(event: KeyboardEvent, corners: RoofCorners, actions: RoofKeyActions): void {
  const next = nudgeCandidate(corners.candidate(), event.key, CANDIDATE_STEP_MM)
  if (next === null) return
  event.preventDefault()
  corners.setCandidate(next)
  const outline = outlineTo(corners, actions.snap(next))
  corners.show({ announcement: candidateSentence(next), ...(outline ? { outline } : {}) })
}

/** The arrow keys, Enter, and Escape of the Roof tool, on the one key listener the tool owns. */
export function useRoofToolKeys(corners: RoofCorners, actions: RoofKeyActions): void {
  useArmedToolKeydown(true, (event) => {
    if (keyBelongsElsewhere(event)) return
    if (event.key === ESCAPE_KEY) dropOnEscape(corners, event)
    else if (event.key === ENTER_KEY) setCorner(event, corners, actions)
    else moveCandidate(event, corners, actions)
  })
}
