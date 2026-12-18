import { useActiveTool } from './active-tool-context'
import { toolLabel } from './tool-label'
import { useToolRegistry } from './tool-registry-context'

/** The label of the active tool, resolved through the tool registry. */
export function useActiveToolLabel(): string {
  return toolLabel(useToolRegistry(), useActiveTool().tool)
}
