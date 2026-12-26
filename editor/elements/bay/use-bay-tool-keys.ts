import type { MutableRefObject } from 'react'
import type { Point } from '../../../core'
import { isRepeatedEnter } from '../../plan/activation-keys'
import { CANDIDATE_STEP_MM, nudgeCandidate } from '../../plan/keyboard-candidate'
import { claimKeystroke, keyBelongsElsewhere, useArmedToolKeydown } from '../../plan/keyboard-guard'

const ENTER_KEY = 'Enter'
const FLIP_KEY = 'f'

/** Whether the key flips the side of the bay: F, in either case, with no modifier held. */
function isFlipKey(event: KeyboardEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return false
  return event.key.toLowerCase() === FLIP_KEY
}

export interface BayKeyActions {
  /** The point the arrow keys move and Enter places at. */
  readonly candidateRef: MutableRefObject<Point>
  /** Makes a point the candidate and shows the ghost there, announcing it. */
  readonly moveCandidate: (point: Point) => void
  /** Places a bay at a point, as a press there does. */
  readonly placeAt: (point: Point) => void
  /** Moves the bay to the other side of its wall, or back. */
  readonly flip: () => void
  /** Whether a bay can be placed at all, which takes an active floor. */
  readonly canPlace: boolean
}

/**
 * The arrow keys, Enter, and F of the Bay window tool, on the one key listener the tool owns. The
 * tool claims F, so fit to content stands down for it while the tool is armed.
 */
export function useBayToolKeys(actions: BayKeyActions): void {
  const { candidateRef, moveCandidate, placeAt, flip, canPlace } = actions
  useArmedToolKeydown(true, (event) => {
    if (keyBelongsElsewhere(event)) return
    if (isFlipKey(event)) {
      event.preventDefault()
      claimKeystroke(event)
      flip()
      return
    }
    if (event.key === ENTER_KEY) {
      if (!canPlace) return
      event.preventDefault()
      if (!isRepeatedEnter(event)) placeAt(candidateRef.current)
      return
    }
    const next = nudgeCandidate(candidateRef.current, event.key, CANDIDATE_STEP_MM)
    if (next === null) return
    event.preventDefault()
    moveCandidate(next)
  })
}
