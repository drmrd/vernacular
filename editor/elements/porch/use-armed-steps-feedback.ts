import { useEffect, useRef, useState, type RefObject } from 'react'
import { freeOpenEdgeSegments, startingFlightPoint, type Porch } from '../../../core'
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

/** The feedback with its sentence as the notice, which the 3D pane shows while the plan is hidden. */
function asSceneNotice({ announcement, ...rest }: ToolFeedback): ToolFeedback {
  return announcement === undefined ? rest : { ...rest, announcement, notice: announcement }
}

type KeyboardGhostFeedback = ReturnType<typeof useKeyboardGhostFeedback>

/**
 * The ghost at the starting place with the notice that says how to move it, which the 3D-only view
 * shows on arming, or undefined without a porch or an open side with room.
 */
function startingInScene(
  readyAt: KeyboardGhostFeedback,
  selected: PorchOnFloor | undefined,
): ToolFeedback | undefined {
  const start = selected && startingFlightPoint(selected.porch)
  return start && asSceneNotice(readyAt(selected, start, porchStepsReadyInSceneSentence))
}

interface PlacementStart {
  /** The start in the 3D-only view. Undefined while the plan shows or no open side has room. */
  readonly inScene: () => ToolFeedback | undefined
  /** The start in the view as it is. */
  readonly feedback: () => ToolFeedback
}

/**
 * What the placement shows at its start. With the plan hidden the ghost stands at the starting place
 * and the notice says how to move it. Otherwise a keyboard arm says that the flight at its ghost is
 * ready, and a pointer arm asks for a click on an open side.
 */
function useStart(selected: PorchOnFloor | undefined): PlacementStart {
  const { feedback } = useToolFeedback()
  const planShown = usePlanShown()
  const porch = selected?.porch
  const readyAt = useKeyboardGhostFeedback()
  // A keyboard arm hands over the point of its ghost as the candidate; a pointer arm hands none.
  const [keyboardArm] = useState({ porch, point: feedback.candidate })
  const inScene = () => (planShown ? undefined : startingInScene(readyAt, selected))
  function onThePlan(): ToolFeedback {
    if (selected && keyboardArm.point && keyboardArm.porch === porch)
      return readyAt(selected, keyboardArm.point, porchStepsReadySentence)
    return {
      announcement: PORCH_STEPS_ARMED_SENTENCE,
      ...(porch && { marks: freeOpenEdgeSegments(porch) }),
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
function keptOnThePlan({ ghost, candidate }: ToolFeedback, porch: Porch | undefined): ToolFeedback {
  return {
    ...(ghost && { ghost }),
    ...(candidate && { candidate }),
    ...(porch && { marks: freeOpenEdgeSegments(porch) }),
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
    moveGhost(
      flight && porchStepsGhost(flight, contextOf(selected)),
      point,
      freeOpenEdgeSegments(selected.porch),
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
 * porch or of the ground draws the ghost again in silence. In the 3D-only view a placement that found
 * no room shows its start at the change that makes the room, because no pointer can start it there.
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
  const gradeElevation = selected && contextOf(selected).gradeElevation
  // Read through a ref, because these change with every zoom of the plan and every move of the
  // ghost, neither of which must show the arm again.
  const latest = useLatestOf({
    feedback,
    start: useStart(selected),
    redrawInSilence: useSilentRedraw(selected, lastSceneAim),
  })
  const lastShownOver = useLastShownOver()
  useEffect(() => {
    const last = lastShownOver.current
    const now = { planShown, porch }
    lastShownOver.current = now
    const { feedback: shown, start, redrawInSilence } = latest.current
    const startsLate = !shown.candidate && start.inScene() !== undefined
    if (last && goesOn(last, now) && !startsLate) return redrawInSilence()
    if (last && cameBackToThePlan(last, now)) return show(keptOnThePlan(shown, porch))
    show(start.feedback())
  }, [show, floor, porch, gradeElevation, planShown, latest, lastShownOver])
}
