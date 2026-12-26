import type { MutableRefObject } from 'react'
import type { Point, TurnDirection } from '../../../core'
import { isRepeatedEnter } from '../../plan/activation-keys'
import { CANDIDATE_STEP_MM, nudgeCandidate } from '../../plan/keyboard-candidate'
import { keyBelongsElsewhere, useArmedToolKeydown } from '../../plan/keyboard-guard'
import { turnDirectionOf } from '../../plan/turn-key'
import { snapBypassed } from './chimney-snap-bypass'

const ENTER_KEY = 'Enter'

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

/** The arrow keys, Enter, and R of the Chimney tool, on the one key listener the tool owns. */
export function useChimneyToolKeys(actions: ChimneyKeyActions): void {
  const { candidateRef, moveCandidate, placeAt, turn, canPlace } = actions
  useArmedToolKeydown(true, (event) => {
    if (keyBelongsElsewhere(event)) return
    if (event.key === ENTER_KEY) {
      if (!canPlace) return
      event.preventDefault()
      if (!isRepeatedEnter(event)) placeAt(candidateRef.current, snapBypassed(event))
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
