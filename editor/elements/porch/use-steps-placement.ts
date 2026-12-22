import { useContext } from 'react'
import type { Porch } from '../../../core'
import { ActiveToolContext } from '../../tools/active-tool-context'
import { useArmTool, useToolFeedback } from '../../tools/tool-feedback-context'
import { PLACE_PORCH_STEPS_TOOL_ID } from './porch-steps-tool'
import { startingFlightPoint } from './starting-flight-point'
import { useArmPorchTool } from './use-arm-porch-tool'
import { STEPS_ADDED, useFinishStepsPlacement } from './use-finish-steps-placement'

export interface StepsPlacement {
  /** Absent where no press on the plan can follow: no tool can be armed, or the plan is hidden. */
  readonly arm?: (() => void) | undefined
  /**
   * Arms the placement with the ghost at the starting place, for a press from the keyboard. Absent
   * where `arm` is absent, where no open side has room for steps, and while the placement is armed
   * already.
   */
  readonly armFromKeyboard?: (() => void) | undefined
  /** Whether the placement of steps is the armed tool. */
  readonly armed: boolean
  /** Says that steps were added. It ends the placement when that is armed, and no other tool. */
  readonly finish: () => void
}

/** The placement of steps on the porch as its inspector sees it. */
export function useStepsPlacement(porch: Porch): StepsPlacement {
  const activeTool = useContext(ActiveToolContext)
  const arm = useArmPorchTool(PLACE_PORCH_STEPS_TOOL_ID)
  const armTool = useArmTool()
  const finishPlacement = useFinishStepsPlacement()
  const { show } = useToolFeedback()
  const placementArmed = activeTool?.tool === PLACE_PORCH_STEPS_TOOL_ID
  const start = startingFlightPoint(porch)

  return {
    arm,
    armed: placementArmed,
    armFromKeyboard:
      arm && !placementArmed && start
        ? () => armTool(PLACE_PORCH_STEPS_TOOL_ID, { candidate: start })
        : undefined,
    finish: placementArmed ? finishPlacement : () => show(STEPS_ADDED),
  }
}
