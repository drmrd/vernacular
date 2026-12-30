import { useContext } from 'react'
import { startingFlightPoint, type PorchContext } from '../../../core'
import { ActiveToolContext } from '../../tools/active-tool-context'
import { useArmTool } from '../../tools/tool-feedback-context'
import { PLACE_PORCH_STEPS_TOOL_ID } from './porch-steps-tool'
import { useShowFloorOfPorch, type PorchFloorRef } from './use-show-floor-of-porch'

export interface StepsPlacement {
  /**
   * Arms the placement, for a pointer click. Absent where no tool can be armed. With the plan hidden
   * the placement takes its ghost to the starting place.
   */
  readonly arm?: (() => void) | undefined
  /**
   * Arms the placement with the ghost at the starting place, for a press from the keyboard. Absent
   * where `arm` is absent, where no open side has room for steps, and while the placement is armed
   * already.
   */
  readonly armFromKeyboard?: (() => void) | undefined
  /** Whether the placement of steps is the armed tool. */
  readonly armed: boolean
}

/**
 * The placement of steps on the porch as its inspector sees it. Either way to arm it shows the floor
 * of the porch first.
 */
export function useStepsPlacement(
  porchFloorRef: PorchFloorRef,
  context: PorchContext,
): StepsPlacement {
  const activeTool = useContext(ActiveToolContext)
  const setTool = activeTool?.setTool
  const showFloor = useShowFloorOfPorch(porchFloorRef)
  const arm =
    setTool &&
    (() => {
      showFloor()
      setTool(PLACE_PORCH_STEPS_TOOL_ID)
    })
  const armTool = useArmTool()
  const placementArmed = activeTool?.tool === PLACE_PORCH_STEPS_TOOL_ID
  const start = startingFlightPoint(porchFloorRef.porch, context)

  return {
    arm,
    armed: placementArmed,
    armFromKeyboard:
      arm && !placementArmed && start
        ? () => {
            showFloor()
            armTool(PLACE_PORCH_STEPS_TOOL_ID, { candidate: start })
          }
        : undefined,
  }
}
