import type { RefObject } from 'react'
import type { Point } from '../../../core'
import { useEditorSession, useScenePlacementStore } from '../../../bridge'
import { isActivationKey } from '../../plan/activation-keys'
import { pressedArmedToolControl } from '../../plan/focus-armed-tool-control'
import {
  CANDIDATE_STEP_MM,
  nudgeCandidate,
  nudgeCandidateInView,
} from '../../plan/keyboard-candidate'
import { keyBelongsElsewhere, useArmedToolKeydown } from '../../plan/keyboard-guard'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { usePlanShown } from '../../viewport/view-mode'
import { porchStepsGhostSentence } from './porch-tool-messages'
import { useKeyboardGhostFeedback } from './use-keyboard-ghost-feedback'
import { usePlaceFlightCandidate } from './use-place-porch-steps'
import { useShownCandidate, type ShownSceneAim } from './use-porch-steps-candidate'
import type { PorchOnFloor } from './use-selected-porch'

/** The arrow nudge, which follows the camera of the 3D pane while the plan is hidden. */
function useNudgeAsSeen(): (point: Point, key: string) => Point | null {
  const planShown = usePlanShown()
  const scenePlacement = useScenePlacementStore()
  return (point, key) => {
    const viewForward = planShown ? null : scenePlacement?.getViewForward()
    return viewForward
      ? nudgeCandidateInView(point, key, CANDIDATE_STEP_MM, viewForward)
      : nudgeCandidate(point, key, CANDIDATE_STEP_MM)
  }
}

/**
 * The arrow keys move the candidate one step and the ghost with it, snapped to the open side in
 * reach or floating, and say where it stands. They dispatch nothing. Enter or Space adds the flight
 * the ghost at the candidate shows, that of the last aim of the 3D pane included, and gives the
 * focus back to "Add steps". With the plan hidden, the arrows move the candidate as seen from the
 * camera of the 3D pane.
 */
export function usePorchStepsToolKeys(
  selected: PorchOnFloor | undefined,
  lastSceneAim: RefObject<ShownSceneAim | null>,
): void {
  const session = useEditorSession()
  const { show, feedback } = useToolFeedback()
  const ghostAt = useKeyboardGhostFeedback()
  const placeCandidate = usePlaceFlightCandidate()
  const shownAt = useShownCandidate(lastSceneAim)
  const nudge = useNudgeAsSeen()
  useArmedToolKeydown(true, (event) => {
    if (keyBelongsElsewhere(event) || selected === undefined) return
    const candidatePoint = feedback.candidate
    if (isActivationKey(event)) {
      event.preventDefault()
      const addSteps = pressedArmedToolControl()
      const shown = candidatePoint && shownAt(selected, candidatePoint)
      if (placeCandidate(selected, shown)) addSteps?.focus()
      return
    }
    const next = candidatePoint && nudge(candidatePoint, event.key)
    if (!next) return
    event.preventDefault()
    const { units } = session.getProject().meta
    show(
      ghostAt(selected, next, (name, flight) =>
        porchStepsGhostSentence(name, flight.position, units),
      ),
    )
  })
}
