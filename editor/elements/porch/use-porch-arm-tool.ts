import { useEffect } from 'react'
import {
  asNewUndoStep,
  middleOfLongestOpenEdge,
  porchArmPlacement,
  roofRectangleCorners,
  setPorchOutlineAndSteps,
  type PorchArmPlacement,
  type RoofRectangle,
} from '../../../core'
import { useActiveFloorId, useEditorSession } from '../../../bridge'
import type { PlacementResult } from '../../plan/outline-corners'
import { useOutlineCorners } from '../../plan/use-outline-corners'
import { useRectangleTool } from '../../plan/use-rectangle-tool'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useReturnToSelect } from '../../tools/tool-feedback-context'
import {
  PORCH_ARM_ADDED_SENTENCE,
  PORCH_ARM_ARMED_SENTENCE,
  porchArmCornerSetSentence,
  porchArmRefusalSentence,
} from './porch-tool-messages'
import { usePorchOfTool } from './use-selected-porch'

const ARM_SENTENCES = {
  noFloor: porchArmRefusalSentence('no-floor'),
  cornerSet: porchArmCornerSetSentence,
}

/**
 * Two primary presses, or two Enters at the candidate, join their rectangle to the selected porch
 * and return to Select. The candidate starts at the middle of the longest open edge, and the outline
 * on the plan is that of the porch with the arm. A refused rectangle leaves the tool armed.
 */
export function usePorchArmTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const returnToSelect = useReturnToSelect()
  const floorId = useActiveFloorId()
  const selected = usePorchOfTool()
  const porchId = selected?.porch.id ?? ''
  const corners = useOutlineCorners(floorId, {
    start: selected && middleOfLongestOpenEdge(selected.porch),
  })

  const { show } = corners
  useEffect(() => show({ announcement: PORCH_ARM_ARMED_SENTENCE }), [show])

  function placementOn(rectangle: RoofRectangle, targetFloorId: string): PorchArmPlacement {
    const target = { floorId: targetFloorId, porchId }
    return porchArmPlacement(session.getProject(), target, roofRectangleCorners(rectangle))
  }

  function outlineOf(rectangle: RoofRectangle, targetFloorId: string) {
    const placement = placementOn(rectangle, targetFloorId)
    return 'outline' in placement ? placement.outline.map(({ start }) => start) : undefined
  }

  function place(rectangle: RoofRectangle, targetFloorId: string): PlacementResult | undefined {
    const placement = placementOn(rectangle, targetFloorId)
    if ('refusal' in placement) return { refusal: porchArmRefusalSentence(placement.refusal) }
    // Outline commands merge in a drag, but every arm is an undo step of its own.
    session.dispatch(asNewUndoStep(setPorchOutlineAndSteps(targetFloorId, porchId, placement)))
    returnToSelect({ announcement: PORCH_ARM_ADDED_SENTENCE, transient: true })
    return undefined
  }

  return useRectangleTool(corners, {
    armed: true,
    floorId,
    sentences: ARM_SENTENCES,
    place,
    outlineOf,
  })
}
