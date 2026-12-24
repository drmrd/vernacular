import { useMemo, useRef, type PointerEvent, type RefObject } from 'react'
import type { SceneAim } from '../../../core'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useViewport } from '../../plan/viewport-context'
import type { ToolSceneHandlers, ToolSession } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { porchStepsGhost } from './porch-steps-ghost'
import { useArmedStepsFeedback } from './use-armed-steps-feedback'
import { useLatestOf } from './use-latest-of'
import { useFlightPlacement, type FlightPlacement } from './use-place-porch-steps'
import {
  usePorchContext,
  usePorchStepsCandidate,
  usePorchStepsSceneCandidate,
  type ShownSceneAim,
} from './use-porch-steps-candidate'
import { usePorchStepsToolKeys } from './use-porch-steps-tool-keys'
import { usePorchOfTool, type PorchOnFloor } from './use-selected-porch'

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

interface PorchStepsPlanHandlers {
  readonly onPointerDown: (event: PlanPointerEvent) => void
  readonly onPointerMove: (event: PlanPointerEvent) => void
  readonly onPointerLeave: () => void
}

/** The plan handlers of this render, over the selected porch and the viewport as they are now. */
function usePorchStepsPlanHandlers(
  selected: PorchOnFloor | undefined,
  placement: FlightPlacement,
): PorchStepsPlanHandlers {
  const { moveGhost } = useToolFeedback()
  const { viewport } = useViewport()
  const candidateAt = usePorchStepsCandidate()
  const contextOf = usePorchContext()

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON || selected === undefined) return
    placement.place(selected, candidateAt(selected, eventToWorld(event, viewport)))
  }

  function onPointerMove(event: PlanPointerEvent): void {
    if (selected === undefined || placement.isSpent()) return
    const point = eventToWorld(event, viewport)
    const candidate = candidateAt(selected, point)
    moveGhost(candidate && porchStepsGhost(candidate, contextOf(selected)), point)
  }

  return { onPointerDown, onPointerMove, onPointerLeave: () => moveGhost(undefined) }
}

/**
 * The scene handlers of this render: an aim moves the ghost in silence and is kept as the last aim,
 * and a click places it.
 */
function usePorchStepsSceneHandlers(
  selected: PorchOnFloor | undefined,
  lastSceneAim: RefObject<ShownSceneAim | null>,
  placement: FlightPlacement,
): ToolSceneHandlers {
  const { moveGhost } = useToolFeedback()
  const sceneCandidateAt = usePorchStepsSceneCandidate()
  const contextOf = usePorchContext()

  function onAim(aim: SceneAim): void {
    // A second click aims before it places, and must not leave a ghost behind the added flight.
    if (selected === undefined || placement.isSpent()) return
    const { point, candidate } = sceneCandidateAt(selected, aim)
    lastSceneAim.current = { point, aim }
    moveGhost(candidate && porchStepsGhost(candidate, contextOf(selected)), point)
  }

  function onPlace(aim: SceneAim): void {
    if (selected === undefined) return
    placement.place(selected, sceneCandidateAt(selected, aim).candidate)
  }

  return { onAim, onPlace }
}

interface PorchStepsHandlers {
  readonly plan: PorchStepsPlanHandlers
  readonly scene: ToolSceneHandlers
}

/** A session of one identity whose handlers call those of the latest commit. */
function useSessionOfLatest(handlers: PorchStepsHandlers): ToolSession {
  const latest = useLatestOf(handlers)
  return useMemo(
    () => ({
      plan: {
        onPointerDown: (event) => latest.current.plan.onPointerDown(event),
        onPointerMove: (event) => latest.current.plan.onPointerMove(event),
        onPointerLeave: () => latest.current.plan.onPointerLeave(),
      },
      scene: {
        placedName: 'steps',
        onAim: (aim) => latest.current.scene.onAim(aim),
        onPlace: (aim) => latest.current.scene.onPlace(aim),
      },
    }),
    [latest],
  )
}

/**
 * A ghost flight follows the pointer over the plan, snapped to an open side within reach and
 * floating beyond. One primary press on an open side of the selected porch adds a flight there and
 * returns to Select. Any other press says where steps go and leaves the tool armed. Without a
 * selected porch there is nothing to add steps to, so the tool returns to Select.
 *
 * Armed from the keyboard, the ghost starts at the starting place and the tool says that the
 * flight is ready. The arrow keys move the ghost, and Enter or Space adds the flight at it.
 *
 * The session keeps its identity across renders: its handlers call those of the latest commit, so
 * a pointer move that redraws the ghost does not hand the panes a new session.
 */
export function usePorchStepsSession(): ToolSession {
  const selected = usePorchOfTool()
  const lastSceneAim = useRef<ShownSceneAim | null>(null)
  const placement = useFlightPlacement()
  useArmedStepsFeedback(selected, lastSceneAim)
  usePorchStepsToolKeys(selected, lastSceneAim, placement)

  return useSessionOfLatest({
    plan: usePorchStepsPlanHandlers(selected, placement),
    scene: usePorchStepsSceneHandlers(selected, lastSceneAim, placement),
  })
}
