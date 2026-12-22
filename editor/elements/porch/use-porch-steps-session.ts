import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react'
import { freeOpenEdgeSegments, startingFlightPoint, type SceneAim } from '../../../core'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useViewport } from '../../plan/viewport-context'
import type { ToolSceneHandlers, ToolSession } from '../../tools/tool-entry'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { usePlanShown } from '../../viewport/view-mode'
import {
  PORCH_STEPS_ARMED_SENTENCE,
  porchStepsReadyInSceneSentence,
  porchStepsReadySentence,
} from './porch-tool-messages'
import { useKeyboardGhostFeedback } from './use-keyboard-ghost-feedback'
import { porchStepsGhost } from './porch-steps-ghost'
import { usePlaceFlightCandidate, usePlacePorchSteps } from './use-place-porch-steps'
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
function usePorchStepsPlanHandlers(selected: PorchOnFloor | undefined): PorchStepsPlanHandlers {
  const { moveGhost } = useToolFeedback()
  const { viewport } = useViewport()
  const candidateAt = usePorchStepsCandidate()
  const contextOf = usePorchContext()
  const place = usePlacePorchSteps()

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON || selected === undefined) return
    place(selected, eventToWorld(event, viewport))
  }

  function onPointerMove(event: PlanPointerEvent): void {
    if (selected === undefined) return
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
): ToolSceneHandlers {
  const { moveGhost } = useToolFeedback()
  const sceneCandidateAt = usePorchStepsSceneCandidate()
  const contextOf = usePorchContext()
  const placeCandidate = usePlaceFlightCandidate()

  function onAim(aim: SceneAim): void {
    if (selected === undefined) return
    const { point, candidate } = sceneCandidateAt(selected, aim)
    lastSceneAim.current = { point, aim }
    moveGhost(candidate && porchStepsGhost(candidate, contextOf(selected)), point)
  }

  function onPlace(aim: SceneAim): void {
    if (selected === undefined) return
    placeCandidate(selected, sceneCandidateAt(selected, aim).candidate)
  }

  return { onAim, onPlace, onLeave: () => moveGhost(undefined) }
}

/** The feedback with its sentence as the notice, which the 3D pane shows while the plan is hidden. */
function asSceneNotice({ announcement, ...rest }: ToolFeedback): ToolFeedback {
  return announcement === undefined ? rest : { ...rest, announcement, notice: announcement }
}

/**
 * What the armed tool shows, again whenever the porch or the view changes. With the plan hidden the
 * ghost stands at the starting place and the notice says how to move it. Otherwise a keyboard arm
 * says that the flight at its ghost is ready, and a pointer arm asks for a click on an open side.
 */
function useArmedFeedback(selected: PorchOnFloor | undefined): void {
  const { show, feedback } = useToolFeedback()
  const planShown = usePlanShown()
  const porch = selected?.porch
  const readyAtThisRender = useKeyboardGhostFeedback()
  // A keyboard arm hands over the point of its ghost as the candidate; a pointer arm hands none.
  const [keyboardArm] = useState(() => ({
    porch,
    ready:
      selected &&
      feedback.candidate &&
      readyAtThisRender(selected, feedback.candidate, porchStepsReadySentence),
  }))
  const floorId = selected?.floorId
  const floor = selected?.floor
  // Read through a ref: it changes with every zoom of the plan, which must not show the arm again.
  const readyAtNow = useRef(readyAtThisRender)
  useLayoutEffect(() => {
    readyAtNow.current = readyAtThisRender
  })
  useEffect(() => {
    const readyAt = readyAtNow.current
    const start = porch && startingFlightPoint(porch)
    if (!planShown && floorId && floor && porch && start) {
      const ready = readyAt({ floorId, floor, porch }, start, porchStepsReadyInSceneSentence)
      return show(asSceneNotice(ready))
    }
    if (keyboardArm.ready && keyboardArm.porch === porch) return show(keyboardArm.ready)
    // The marks come from the porch as it is, so an undo that changes the porch marks it again.
    show({
      announcement: PORCH_STEPS_ARMED_SENTENCE,
      ...(porch && { marks: freeOpenEdgeSegments(porch) }),
    })
  }, [show, floorId, floor, porch, planShown, keyboardArm])
}

interface PorchStepsHandlers {
  readonly plan: PorchStepsPlanHandlers
  readonly scene: ToolSceneHandlers
}

/** A session of one identity whose handlers call those of the latest commit. */
function useSessionOfLatest(handlers: PorchStepsHandlers): ToolSession {
  const latest = useRef(handlers)
  useLayoutEffect(() => {
    latest.current = handlers
  })
  return useMemo(
    () => ({
      plan: {
        onPointerDown: (event) => latest.current.plan.onPointerDown(event),
        onPointerMove: (event) => latest.current.plan.onPointerMove(event),
        onPointerLeave: () => latest.current.plan.onPointerLeave(),
      },
      scene: {
        onAim: (aim) => latest.current.scene.onAim(aim),
        onLeave: () => latest.current.scene.onLeave(),
        onPlace: (aim) => latest.current.scene.onPlace(aim),
      },
    }),
    [],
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
  useArmedFeedback(selected)
  usePorchStepsToolKeys(selected, lastSceneAim)

  return useSessionOfLatest({
    plan: usePorchStepsPlanHandlers(selected),
    scene: usePorchStepsSceneHandlers(selected, lastSceneAim),
  })
}
