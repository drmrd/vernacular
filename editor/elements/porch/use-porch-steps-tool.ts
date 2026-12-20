import { useEffect, type PointerEvent } from 'react'
import {
  addPorchSteps,
  freeOpenEdgeSegments,
  openEdgeAt,
  PORCH_KIND_ID,
  withNewPorchSteps,
  type Porch,
  type PorchSteps,
} from '../../../core'
import {
  useActiveFloorId,
  useEditorSession,
  useSceneGraph,
  useSelectedElements,
} from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useOptionalSnapPreferences } from '../../plan/snap-preferences-context'
import { useViewport } from '../../plan/viewport-context'
import { DEFAULT_TOOL, useActiveTool } from '../../tools/active-tool-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { PORCH_STEPS_ARMED_SENTENCE, PORCH_STEPS_REFUSED_SENTENCE } from './porch-tool-messages'
import { useFinishStepsPlacement } from './use-finish-steps-placement'

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

interface PorchOnFloor {
  readonly floorId: string
  readonly porch: Porch
}

/**
 * The porch of the active floor that is the whole selection. It is read from the project, because
 * an undo can take the porch away and leave its reference in the selection.
 */
function useSelectedPorch(): PorchOnFloor | undefined {
  const session = useEditorSession()
  const floorId = useActiveFloorId()
  const [element, ...others] = useSelectedElements()
  // Subscribes to the changes of the project, which the session does not announce by itself.
  useSceneGraph()
  if (element?.kind !== PORCH_KIND_ID || others.length > 0) return undefined
  const floor = session.getProject().floors.find((candidate) => candidate.id === floorId)
  const porch = floor?.porches?.find((candidate) => candidate.id === element.id)
  return floor && porch && { floorId: floor.id, porch }
}

/**
 * The flight a press adds to the porch, if the press is on an open side with room. The snap radius
 * decides how near counts, also with snapping off, because it finds a side and moves no point.
 */
function useFlightAtPress(): (porch: Porch, event: PlanPointerEvent) => PorchSteps | undefined {
  const { viewport } = useViewport()
  const { pixelRadius } = useOptionalSnapPreferences()
  return (porch, event) => {
    const place = openEdgeAt(porch, eventToWorld(event, viewport), pixelRadius / viewport.scale)
    return place && withNewPorchSteps(porch, place)?.at(-1)
  }
}

/**
 * One primary press on an open side of the selected porch adds a flight there and returns to
 * Select. Any other press says where steps go and leaves the tool armed. Without a selected porch
 * there is nothing to add steps to, so the tool returns to Select.
 */
export function usePorchStepsTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const { setTool } = useActiveTool()
  const { show } = useToolFeedback()
  const finishPlacement = useFinishStepsPlacement()
  const selected = useSelectedPorch()
  const flightAtPress = useFlightAtPress()
  const porchIsSelected = selected !== undefined

  const porch = selected?.porch
  useEffect(() => {
    // The marks come from the porch as it is, so an undo that changes the porch marks it again.
    show({
      announcement: PORCH_STEPS_ARMED_SENTENCE,
      ...(porch && { marks: freeOpenEdgeSegments(porch) }),
    })
  }, [show, porch])

  useEffect(() => {
    if (!porchIsSelected) setTool(DEFAULT_TOOL)
  }, [porchIsSelected, setTool])

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON || selected === undefined) return
    const flight = flightAtPress(selected.porch, event)
    if (flight === undefined) {
      return show({
        notice: PORCH_STEPS_REFUSED_SENTENCE,
        marks: freeOpenEdgeSegments(selected.porch),
      })
    }
    session.dispatch(addPorchSteps(selected.floorId, selected.porch.id, flight))
    finishPlacement()
  }

  return { onPointerDown }
}
