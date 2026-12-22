import { useContext } from 'react'
import { ActiveToolContext, DEFAULT_TOOL } from './active-tool-context'
import type { ToolEntry } from './tool-entry'
import { useToolRegistry } from './tool-registry-context'

/** The entry of the armed tool. It is that of Select where no tool can be armed. */
function useArmedTool(): ToolEntry | undefined {
  const tool = useContext(ActiveToolContext)?.tool ?? DEFAULT_TOOL
  return useToolRegistry().tool(tool)
}

/** Whether the armed tool works on the selected element. False where no tool can be armed. */
export function useArmedToolKeepsSelection(): boolean {
  return useArmedTool()?.keepsSelection === true
}

/** Whether the armed tool also places in the 3D pane. False where no tool can be armed. */
export function useArmedToolPlacesInScene(): boolean {
  return useArmedTool()?.placesInScene === true
}

/** Whether the armed tool answers the arrow keys, Enter, and Space while the focus is on the plan. */
export function useArmedToolTakesPlanKeys(): boolean {
  return useArmedTool()?.takesPlanKeys === true
}
