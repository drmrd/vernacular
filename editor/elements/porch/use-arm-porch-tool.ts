import { useContext } from 'react'
import { ActiveToolContext, type ToolId } from '../../tools/active-tool-context'
import { usePlanShown } from '../../viewport/view-mode'

/**
 * Arms a tool that adds to the selected porch. Absent where no press on the plan can follow: no tool
 * can be armed, or the plan is hidden.
 */
export function useArmPorchTool(tool: ToolId): (() => void) | undefined {
  const setTool = useContext(ActiveToolContext)?.setTool
  const planShown = usePlanShown()
  return planShown && setTool ? () => setTool(tool) : undefined
}
