import { useEffect, type PointerEvent } from 'react'
import {
  addPorchSteps,
  freeOpenEdgeSegments,
  openEdgeAt,
  withNewPorchSteps,
  type Porch,
  type PorchSteps,
} from '../../../core'
import { useEditorSession } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useSnapRadiusMm } from '../../plan/use-snap-radius'
import { useViewport } from '../../plan/viewport-context'
import type { ToolSession } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { PORCH_STEPS_ARMED_SENTENCE, PORCH_STEPS_REFUSED_SENTENCE } from './porch-tool-messages'
import { useFinishStepsPlacement } from './use-finish-steps-placement'
import { porchStepsGhost, usePorchStepsCandidate } from './use-porch-steps-ghost'
import { usePorchOfTool } from './use-selected-porch'

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

/**
 * The flight a press adds to the porch, if the press is on an open side with room. The snap radius
 * decides how near counts, also with snapping off, because it finds a side and moves no point.
 */
function useFlightAtPress(): (porch: Porch, event: PlanPointerEvent) => PorchSteps | undefined {
  const { viewport } = useViewport()
  const snapRadiusMm = useSnapRadiusMm()
  return (porch, event) => {
    const place = openEdgeAt(porch, eventToWorld(event, viewport), snapRadiusMm)
    return place && withNewPorchSteps(porch, place)?.at(-1)
  }
}

/**
 * A ghost flight follows the pointer over the plan, snapped to an open side within reach and
 * floating beyond. One primary press on an open side of the selected porch adds a flight there and
 * returns to Select. Any other press says where steps go and leaves the tool armed. Without a
 * selected porch there is nothing to add steps to, so the tool returns to Select.
 */
export function usePorchStepsSession(): ToolSession {
  const session = useEditorSession()
  const { show, moveGhost } = useToolFeedback()
  const { viewport } = useViewport()
  const candidateAt = usePorchStepsCandidate()
  const finishPlacement = useFinishStepsPlacement()
  const selected = usePorchOfTool()
  const flightAtPress = useFlightAtPress()

  const porch = selected?.porch
  useEffect(() => {
    // The marks come from the porch as it is, so an undo that changes the porch marks it again.
    show({
      announcement: PORCH_STEPS_ARMED_SENTENCE,
      ...(porch && { marks: freeOpenEdgeSegments(porch) }),
    })
  }, [show, porch])

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON || selected === undefined) return
    const flight = flightAtPress(selected.porch, event)
    if (flight === undefined) {
      const candidate = candidateAt(selected, eventToWorld(event, viewport))
      return show({
        notice: PORCH_STEPS_REFUSED_SENTENCE,
        marks: freeOpenEdgeSegments(selected.porch),
        ...(candidate && { ghost: porchStepsGhost(candidate) }),
      })
    }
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
    const candidate = candidateAt(selected, eventToWorld(event, viewport))
    moveGhost(candidate && porchStepsGhost(candidate))
  }

  return { plan: { onPointerDown, onPointerMove, onPointerLeave: () => moveGhost(undefined) } }
}
