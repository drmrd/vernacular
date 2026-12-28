import { useContext } from 'react'
import { ActiveToolContext, type ToolId } from '../../tools/active-tool-context'
import { usePlanShown } from '../../viewport/view-mode'
import { useShowFloorOfPorch, type HostedPorch } from './use-floor-of-porch'

/**
 * Shows the floor of the selected porch and arms a tool that adds to it. Absent where no press on
 * the plan can follow: no tool can be armed, or the plan is hidden.
 */
export function useArmPorchTool(tool: ToolId, hosted: HostedPorch): (() => void) | undefined {
  const setTool = useContext(ActiveToolContext)?.setTool
  const planShown = usePlanShown()
  const showFloor = useShowFloorOfPorch(hosted)
  if (!planShown || !setTool) return undefined
  return () => {
    showFloor()
    setTool(tool)
  }
}
