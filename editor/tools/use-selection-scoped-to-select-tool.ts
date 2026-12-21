import { useEffect, useRef } from 'react'
import type { SelectionStore } from '../../bridge'
import type { ToolId } from './active-tool-context'
import { useToolRegistry } from './tool-registry-context'

/**
 * Drops the selection whenever the editor changes to a tool other than Select that does not keep it.
 * Delete and Escape are editor-wide commands gated only on a non-empty selection, so a selection
 * that outlived the tool left them armed under the wall tool, where Backspace and Escape already
 * mean step back a segment and cancel the run. A tool that works on the selection says so in its
 * registry entry. Under any other, clearing the selection costs the user nothing.
 */
export function useSelectionScopedToSelectTool(tool: ToolId, selection: SelectionStore): void {
  const keepsSelection = useToolRegistry().tool(tool)?.keepsSelection === true
  // Clears only on a change of tool, not at mount: the plan mounts again when it comes back from
  // the 3D view, and that changes no tool.
  const toolRef = useRef(tool)
  useEffect(() => {
    const isLeft = toolRef.current !== tool
    toolRef.current = tool
    if (isLeft && tool !== 'select' && !keepsSelection) {
      selection.clear()
    }
  }, [tool, keepsSelection, selection])
}
