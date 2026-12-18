import type { MutableRefObject } from 'react'
import type { Point } from '../../../core'
import { candidateSentence, CANDIDATE_STEP_MM, nudgeCandidate } from '../../plan/keyboard-candidate'
import { keyBelongsElsewhere, useArmedToolKeydown } from '../../plan/keyboard-guard'
import type { ToolFeedback } from '../../tools/tool-feedback-context'

const ENTER_KEY = 'Enter'

export interface ChimneyKeyActions {
  /** The point the arrow keys move and Enter places at. */
  readonly candidateRef: MutableRefObject<Point>
  /** Puts the ghost on a point, with whatever else the tool feedback carries. */
  readonly showGhostAt: (point: Point, rest?: ToolFeedback) => void
  /** Places a stack at a point, as a press there does. */
  readonly placeAt: (point: Point) => void
}

/** The arrow keys and Enter of the Chimney tool, on the one key listener the tool owns. */
export function useChimneyToolKeys(actions: ChimneyKeyActions): void {
  const { candidateRef, showGhostAt, placeAt } = actions
  useArmedToolKeydown(true, (event) => {
    if (keyBelongsElsewhere(event)) return
    if (event.key === ENTER_KEY) {
      event.preventDefault()
      placeAt(candidateRef.current)
      return
    }
    const next = nudgeCandidate(candidateRef.current, event.key, CANDIDATE_STEP_MM)
    if (next === null) return
    event.preventDefault()
    candidateRef.current = next
    showGhostAt(next, { announcement: candidateSentence(next) })
  })
}
