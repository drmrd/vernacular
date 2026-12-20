import type { MutableRefObject } from 'react'
import type { Point, TurnDirection } from '../../../core'
import { CANDIDATE_STEP_MM, nudgeCandidate } from '../../plan/keyboard-candidate'
import { keyBelongsElsewhere, useArmedToolKeydown } from '../../plan/keyboard-guard'
import { snapBypassed } from './chimney-snap-bypass'

const ENTER_KEY = 'Enter'
const TURN_KEY = 'r'

export interface ChimneyKeyActions {
  /** The point the arrow keys move and Enter places at. */
  readonly candidateRef: MutableRefObject<Point>
  /** Makes a point the candidate and shows the ghost there, announcing it. */
  readonly moveCandidate: (point: Point) => void
  /** Places a stack at a point, as a press there does, at the raw point when the snap is bypassed. */
  readonly placeAt: (point: Point, bypassed: boolean) => void
  /** Turns the rotation the tool holds to its next stop. */
  readonly turn: (direction: TurnDirection) => void
  /** Whether a stack can be placed at all, which takes an active floor. */
  readonly canPlace: boolean
}

/** The way R turns, clockwise with Shift, or `null` for any other key or R with a command modifier. */
function turnDirectionOf(event: KeyboardEvent): TurnDirection | null {
  if (event.metaKey || event.ctrlKey || event.altKey) return null
  if (event.key.toLowerCase() !== TURN_KEY) return null
  return event.shiftKey ? -1 : 1
}

/** The arrow keys, Enter, and R of the Chimney tool, on the one key listener the tool owns. */
export function useChimneyToolKeys(actions: ChimneyKeyActions): void {
  const { candidateRef, moveCandidate, placeAt, turn, canPlace } = actions
  useArmedToolKeydown(true, (event) => {
    if (keyBelongsElsewhere(event)) return
    if (event.key === ENTER_KEY) {
      if (!canPlace) return
      event.preventDefault()
      placeAt(candidateRef.current, snapBypassed(event))
      return
    }
    const direction = turnDirectionOf(event)
    if (direction !== null) {
      event.preventDefault()
      turn(direction)
      return
    }
    const next = nudgeCandidate(candidateRef.current, event.key, CANDIDATE_STEP_MM)
    if (next === null) return
    event.preventDefault()
    moveCandidate(next)
  })
}
