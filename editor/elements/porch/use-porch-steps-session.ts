import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { addPorchSteps, freeOpenEdgeSegments } from '../../../core'
import { useEditorSession } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useViewport } from '../../plan/viewport-context'
import type { ToolSession } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import {
  PORCH_STEPS_ARMED_SENTENCE,
  PORCH_STEPS_REFUSED_SENTENCE,
  porchStepsReadySentence,
} from './porch-tool-messages'
import { useFinishStepsPlacement } from './use-finish-steps-placement'
import { useKeyboardGhostFeedback } from './use-keyboard-ghost-feedback'
import { porchStepsGhost } from './porch-steps-ghost'
import { usePorchStepsCandidate } from './use-porch-steps-candidate'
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
  const session = useEditorSession()
  const { show, moveGhost } = useToolFeedback()
  const { viewport } = useViewport()
  const candidateAt = usePorchStepsCandidate()
  const finishPlacement = useFinishStepsPlacement()

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON || selected === undefined) return
    const candidate = candidateAt(selected, eventToWorld(event, viewport))
    if (candidate?.kind !== 'snapped') {
      return show({
        notice: PORCH_STEPS_REFUSED_SENTENCE,
        marks: freeOpenEdgeSegments(selected.porch),
        ...(candidate && { ghost: porchStepsGhost(candidate) }),
      })
    }
    const { flight } = candidate.preview
    const outcome = session.dispatch(addPorchSteps(selected.floorId, selected.porch.id, flight))
    if (outcome.status === 'rejected') {
      return show({
        notice: outcome.rejection.message,
        marks: freeOpenEdgeSegments(selected.porch),
      })
    }
    finishPlacement()
  }

  function onPointerMove(event: PlanPointerEvent): void {
    if (selected === undefined) return
    const point = eventToWorld(event, viewport)
    const candidate = candidateAt(selected, point)
    moveGhost(candidate && porchStepsGhost(candidate), point)
  }

  return { onPointerDown, onPointerMove, onPointerLeave: () => moveGhost(undefined) }
}

/**
 * A ghost flight follows the pointer over the plan, snapped to an open side within reach and
 * floating beyond. One primary press on an open side of the selected porch adds a flight there and
 * returns to Select. Any other press says where steps go and leaves the tool armed. Without a
 * selected porch there is nothing to add steps to, so the tool returns to Select.
 *
 * The session keeps its identity across renders: its handlers call those of the latest commit, so
 * a pointer move that redraws the ghost does not hand the panes a new session.
 */
export function usePorchStepsSession(): ToolSession {
  const { show, feedback } = useToolFeedback()
  const selected = usePorchOfTool()
  const porch = selected?.porch
  const readyAt = useKeyboardGhostFeedback()
  // A keyboard arm hands over the point of its ghost as the candidate; a pointer arm hands none.
  const [keyboardArm] = useState(() => ({
    porch,
    ready:
      selected &&
      feedback.candidate &&
      readyAt(selected, feedback.candidate, (name) => porchStepsReadySentence(name)),
  }))
  useEffect(() => {
    if (keyboardArm.ready && keyboardArm.porch === porch) return show(keyboardArm.ready)
    // The marks come from the porch as it is, so an undo that changes the porch marks it again.
    show({
      announcement: PORCH_STEPS_ARMED_SENTENCE,
      ...(porch && { marks: freeOpenEdgeSegments(porch) }),
    })
  }, [show, porch, keyboardArm])

  usePorchStepsToolKeys(selected)

  const handlers = usePorchStepsPlanHandlers(selected)
  const latest = useRef(handlers)
  useLayoutEffect(() => {
    latest.current = handlers
  })
  return useMemo(
    () => ({
      plan: {
        onPointerDown: (event) => latest.current.onPointerDown(event),
        onPointerMove: (event) => latest.current.onPointerMove(event),
        onPointerLeave: () => latest.current.onPointerLeave(),
      },
    }),
    [],
  )
}
