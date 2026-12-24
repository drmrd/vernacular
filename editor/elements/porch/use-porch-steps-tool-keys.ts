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
import type { FlightPlacement } from './use-place-porch-steps'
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

/** Shows the ghost at a point the keyboard holds and says where it stands. */
function useShowGhostAt(): (selected: PorchOnFloor, point: Point) => void {
  const session = useEditorSession()
  const { show } = useToolFeedback()
  const ghostAt = useKeyboardGhostFeedback()
  return (selected, point) => {
    const { units } = session.getProject().meta
    show(
      ghostAt(selected, point, (name, flight) =>
        porchStepsGhostSentence(name, flight.position, units),
      ),
    )
  }
}

/**
 * The arrow keys move the candidate one step and the ghost with it, snapped to the open side in
 * reach or floating, and say where it stands. They dispatch nothing. Enter or Space adds the flight
 * the ghost at the candidate shows, that of the last aim of the 3D pane included, and gives the
 * focus back to "Add steps". While no ghost is on show, the press shows it and says where it stands
 * instead, so no unseen flight is added. With the plan hidden, the arrows move the candidate as seen
 * from the camera of the 3D pane. A spent placement ignores the arrows.
 */
export function usePorchStepsToolKeys(
  selected: PorchOnFloor | undefined,
  lastSceneAim: RefObject<ShownSceneAim | null>,
  placement: FlightPlacement,
): void {
  const { feedback } = useToolFeedback()
  const showGhostAt = useShowGhostAt()
  const shownAt = useShownCandidate(lastSceneAim)
  const nudge = useNudgeAsSeen()

  function placeOrShow(porchOnFloor: PorchOnFloor): void {
    const { candidate: point, ghost } = feedback
    const flight = point && shownAt(porchOnFloor, point)
    if (flight && !ghost) {
      // The ghost of the keyboard is that of the plan, so the next press must not add the flight of
      // the last aim.
      lastSceneAim.current = null
      return showGhostAt(porchOnFloor, point)
    }
    const addSteps = pressedArmedToolControl()
    if (placement.place(porchOnFloor, flight)) addSteps?.focus()
  }

  useArmedToolKeydown(true, (event) => {
    if (keyBelongsElsewhere(event) || selected === undefined) return
    if (isActivationKey(event)) {
      event.preventDefault()
      if (!event.repeat) placeOrShow(selected)
      return
    }
    if (placement.isSpent()) return
    const next = feedback.candidate && nudge(feedback.candidate, event.key)
    if (!next) return
    event.preventDefault()
    showGhostAt(selected, next)
  })
}
