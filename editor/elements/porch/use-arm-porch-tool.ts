import { useContext } from 'react'
import { ActiveToolContext, type ToolId } from '../../tools/active-tool-context'
import { usePlanShown } from '../../viewport/view-mode'
import { useShowFloorOfPorch, type PorchFloorRef } from './use-show-floor-of-porch'

/**
 * Shows the floor of the selected porch and arms a tool that adds to it. Absent where no press on
 * the plan can follow: no tool can be armed, or the plan is hidden.
 */
export function useArmPorchTool(
  tool: ToolId,
  porchFloorRef: PorchFloorRef,
): (() => void) | undefined {
  const setTool = useContext(ActiveToolContext)?.setTool
  const planShown = usePlanShown()
  const showFloor = useShowFloorOfPorch(porchFloorRef)
  if (!planShown || !setTool) return undefined
  return () => {
    showFloor()
    setTool(tool)
  }
}
