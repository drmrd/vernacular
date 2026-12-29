import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  freeOpenEdgeSegments,
  startingFlightPoint,
  type Porch,
  type PorchContext,
  resolveGradeElevation,
} from '../../../core'
import { useEditorSession } from '../../../bridge'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { usePlanShown } from '../../viewport/view-mode'
import { porchStepsGhost } from './porch-steps-ghost'
import {
  PORCH_STEPS_ARMED_SENTENCE,
  porchStepsReadyInSceneSentence,
  porchStepsReadySentence,
} from './porch-tool-messages'
import { useKeyboardGhostFeedback } from './use-keyboard-ghost-feedback'
import { useLatestOf } from './use-latest-of'
import { usePorchContext, useShownCandidate, type ShownSceneAim } from './use-porch-steps-candidate'
import type { PorchOnFloor } from './use-selected-porch'

type KeyboardGhostFeedback = ReturnType<typeof useKeyboardGhostFeedback>

/**
 * The ghost at the starting place with the spoken sentence that says how to move it, which the
 * 3D-only view takes on arming, or undefined without a porch or an open side with room.
 */
function startingInScene(
  readyAt: KeyboardGhostFeedback,
  selected: PorchOnFloor | undefined,
  contextOf: (selected: PorchOnFloor) => PorchContext,
): ToolFeedback | undefined {
  const start = selected && startingFlightPoint(selected.porch, contextOf(selected))
  return start && readyAt(selected, start, porchStepsReadyInSceneSentence)
}

interface PlacementStart {
  /** The start in the 3D-only view. Undefined while the plan shows or no open side has room. */
  readonly inScene: () => ToolFeedback | undefined
  /** The start in the view as it is. */
  readonly feedback: () => ToolFeedback
}

/**
 * What the placement shows at its start. With the plan hidden the ghost stands at the starting place
 * and the live region says how to move it. Otherwise a keyboard arm says that the flight at its ghost is
 * ready, and a pointer arm asks for a click on an open side.
 */
function useStart(selected: PorchOnFloor | undefined): PlacementStart {
  const { feedback } = useToolFeedback()
  const planShown = usePlanShown()
  const porch = selected?.porch
  const readyAt = useKeyboardGhostFeedback()
  const contextOf = usePorchContext()
  // A keyboard arm hands over the point of its ghost as the candidate; a pointer arm hands none.
  const [keyboardArm] = useState({ porch, point: feedback.candidate })
  const inScene = () => (planShown ? undefined : startingInScene(readyAt, selected, contextOf))
  function onThePlan(): ToolFeedback {
    if (selected && keyboardArm.point && keyboardArm.porch === porch)
      return readyAt(selected, keyboardArm.point, porchStepsReadySentence)
    return {
      announcement: PORCH_STEPS_ARMED_SENTENCE,
      ...(selected && { marks: freeOpenEdgeSegments(selected.porch, contextOf(selected)) }),
    }
  }
  return { inScene, feedback: () => inScene() ?? onThePlan() }
}

/** The view the armed feedback was last shown in, and the porch it was shown over. */
interface ShownOver {
  readonly planShown: boolean
  readonly porch: Porch | undefined
}

/** Whether the plan came back from the 3D-only view over the same porch. */
function cameBackToThePlan(last: ShownOver, now: ShownOver): boolean {
  return now.planShown && !last.planShown && last.porch === now.porch
}

/** Whether the placement goes on in the same view over the same porch, whose parts may have changed. */
function goesOn(last: ShownOver, now: ShownOver): boolean {
  return last.planShown === now.planShown && last.porch?.id === now.porch?.id
}

/**
 * The ghost and the candidate of the feedback, without its sentence or notice, and the marks of the
 * porch as it is: what a switch back to a view with the plan keeps from the 3D-only view.
 */
function keptOnThePlan(
  { ghost, candidate }: ToolFeedback,
  selected: PorchOnFloor | undefined,
  contextOf: (selected: PorchOnFloor) => PorchContext,
): ToolFeedback {
  return {
    ...(ghost && { ghost }),
    ...(candidate && { candidate }),
    ...(selected && { marks: freeOpenEdgeSegments(selected.porch, contextOf(selected)) }),
  }
}

/**
 * Draws a shown ghost again at its candidate, over the porch and the ground as they are now, with
 * the marks of that porch. The candidate stays when no ghost shows or no open side has room, so the
 * arrow keys and Enter go on from it. The sentence and the notice stay too, and nothing is spoken.
 */
function useSilentRedraw(
  selected: PorchOnFloor | undefined,
  lastSceneAim: RefObject<ShownSceneAim | null>,
): () => void {
  const { feedback, moveGhost } = useToolFeedback()
  const shownAt = useShownCandidate(lastSceneAim)
  const contextOf = usePorchContext()
  return () => {
    if (!selected) return
    const { ghost, candidate: point } = feedback
    const flight = ghost && point && shownAt(selected, point)
    const context = contextOf(selected)
    moveGhost(
      flight && porchStepsGhost(flight, context),
      point,
      freeOpenEdgeSegments(selected.porch, context),
    )
  }
}

/**
 * The view and the porch the armed feedback was last shown over, none before the first time. An
 * unmount empties it, because strict mode mounts twice and the second mount must show the start.
 */
function useLastShownOver(): RefObject<ShownOver | null> {
  const lastShownOver = useRef<ShownOver | null>(null)
  useEffect(() => () => void (lastShownOver.current = null), [])
  return lastShownOver
}

/**
 * Shows the start of the placement on arming, on a change of view, and over another porch. A switch
 * back to the plan keeps the ghost where it stood. While the placement goes on, a change of the
 * porch, the ground, or the house draws the ghost again in silence. In the 3D-only view a placement
 * that found no room shows its start at the change that makes the room, because no pointer can start
 * it there.
 */
export function useArmedStepsFeedback(
  selected: PorchOnFloor | undefined,
  lastSceneAim: RefObject<ShownSceneAim | null>,
): void {
  const { show, feedback } = useToolFeedback()
  const planShown = usePlanShown()
  const contextOf = usePorchContext()
  const porch = selected?.porch
  const floor = selected?.floor
  // Every change of a wall, a bay, or a chimney replaces one of these.
  const { site, floors, chimneys } = useEditorSession().getProject()
  const gradeElevation = resolveGradeElevation(site)
  // Read through a ref, because these change with every zoom of the plan and every move of the
  // ghost, neither of which must show the arm again.
  const latest = useLatestOf({
    feedback,
    selected,
    start: useStart(selected),
    redrawInSilence: useSilentRedraw(selected, lastSceneAim),
  })
  const lastShownOver = useLastShownOver()
  useEffect(() => {
    const last = lastShownOver.current
    const now = { planShown, porch }
    lastShownOver.current = now
    const { feedback: shown, start, redrawInSilence, selected: over } = latest.current
    const startsLate = !shown.candidate && start.inScene() !== undefined
    if (last && goesOn(last, now) && !startsLate) return redrawInSilence()
    if (last && cameBackToThePlan(last, now)) return show(keptOnThePlan(shown, over, contextOf))
    show(start.feedback())
  }, [
    show,
    floor,
    porch,
    gradeElevation,
    floors,
    chimneys,
    planShown,
    contextOf,
    latest,
    lastShownOver,
  ])
}
