import { useRef, type RefObject } from 'react'
import { freeOpenEdgeSegments, type Porch } from '../../../core'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { usePlanShown } from '../../viewport/view-mode'
import { porchStepsGhost } from './porch-steps-ghost'
import { usePorchContext, useShownCandidate, type ShownSceneAim } from './use-porch-steps-candidate'
import type { PorchOnFloor } from './use-selected-porch'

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
 * The shown ghost drawn again at its candidate over the porch as it is now, with the marks of that
 * porch and nothing new to say. The notice stays in the 3D-only view, where it says how to move the
 * ghost. Undefined when no ghost is shown or no open side has room.
 */
function useRedrawnGhost(
  selected: PorchOnFloor | undefined,
  lastSceneAim: RefObject<ShownSceneAim | null>,
): () => ToolFeedback | undefined {
  const { ghost, candidate: point, notice } = useToolFeedback().feedback
  const planShown = usePlanShown()
  const shownAt = useShownCandidate(lastSceneAim)
  const contextOf = usePorchContext()
  return () => {
    if (!selected || !ghost || !point) return undefined
    const candidate = shownAt(selected, point)
    return (
      candidate && {
        ghost: porchStepsGhost(candidate, contextOf(selected)),
        candidate: point,
        marks: freeOpenEdgeSegments(selected.porch),
        ...(!planShown && notice && { notice }),
      }
    )
  }
}

/**
 * What the armed placement keeps of its feedback when the porch or the view changes: the ghost where
 * it stood, after a switch back to the plan and after a change of the porch, such as a measure typed
 * in the inspector. Undefined when the placement shows its start again. Each call notes the view and
 * the porch for the next one, so the effect of the armed feedback calls it once in each run.
 */
export function useKeptStepsFeedback(
  selected: PorchOnFloor | undefined,
  lastSceneAim: RefObject<ShownSceneAim | null>,
): () => ToolFeedback | undefined {
  const { feedback } = useToolFeedback()
  const planShown = usePlanShown()
  const redrawn = useRedrawnGhost(selected, lastSceneAim)
  const before = useRef<ShownOver | null>(null)
  return () => {
    const last = before.current
    const now = { planShown, porch: selected?.porch }
    before.current = now
    if (last === null) return undefined
    if (cameBackToThePlan(last, now)) return keptOnThePlan(feedback, now.porch)
    return goesOn(last, now) ? redrawn() : undefined
  }
}
