import type { EditorSession } from '../../../bridge'
import { houseSolidNewlyMetBySteps, type HouseSolid } from '../../../core'
import { committedSnapshot } from '../../../session'

/**
 * Calls `onMet` with the part of the house that standing porch steps newly run into, once for each
 * edit that starts such a meeting, and never for an undo, a redo, or a revert (ADR-0333). Returns a
 * function that stops it.
 */
export function followStepsInTheWay(
  session: EditorSession,
  onMet: (solid: HouseSolid) => void,
): () => void {
  let before = committedSnapshot(session)
  let hasNewStep = false

  const compare = () => {
    const after = committedSnapshot(session)
    const met = hasNewStep ? houseSolidNewlyMetBySteps(before, after) : undefined
    before = after
    hasNewStep = false
    if (met !== undefined) onMet(met)
  }

  const unsubscribe = session.subscribe(({ committed, fromHistory }) => {
    if (committed === null) return
    if (fromHistory === undefined) hasNewStep = true
    // A run of key presses takes its last step back and records it again in one turn, so only the
    // end of the turn shows what the press changed.
    queueMicrotask(compare)
  })

  return () => {
    unsubscribe()
    // A comparison that is still queued then has nothing to say.
    hasNewStep = false
  }
}
