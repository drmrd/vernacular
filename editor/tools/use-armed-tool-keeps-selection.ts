import { useContext } from 'react'
import { ActiveToolContext, DEFAULT_TOOL } from './active-tool-context'
import { useToolRegistry } from './tool-registry-context'

/** Whether the armed tool works on the selected element. False where no tool can be armed. */
export function useArmedToolKeepsSelection(): boolean {
  const tool = useContext(ActiveToolContext)?.tool ?? DEFAULT_TOOL
  return useToolRegistry().tool(tool)?.keepsSelection === true
}
