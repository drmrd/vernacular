import type { RefObject } from 'react'
import { freeOpenEdgeSegments, type Porch } from '../../../core'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { porchStepsGhost } from './porch-steps-ghost'
import { usePorchContext, useShownCandidate, type ShownSceneAim } from './use-porch-steps-candidate'
import type { PorchOnFloor } from './use-selected-porch'

/** The view the armed feedback was last shown in, and the porch it was shown over. */
export interface ShownOver {
  readonly planShown: boolean
  readonly porch: Porch | undefined
}

/** Whether the plan came back from the 3D-only view over the same porch. */
export function cameBackToThePlan(last: ShownOver, now: ShownOver): boolean {
  return now.planShown && !last.planShown && last.porch === now.porch
}

/** Whether the placement goes on in the same view over the same porch, whose parts may have changed. */
export function goesOn(last: ShownOver, now: ShownOver): boolean {
  return last.planShown === now.planShown && last.porch?.id === now.porch?.id
}

/**
 * The ghost and the candidate of the feedback, without its sentence or notice, and the marks of the
 * porch as it is: what a switch back to a view with the plan keeps from the 3D-only view.
 */
export function keptOnThePlan(
  { ghost, candidate }: ToolFeedback,
  porch: Porch | undefined,
): ToolFeedback {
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
export function useSilentRedraw(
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
