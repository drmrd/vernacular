import { useCallback, useEffect, useRef } from 'react'
import type { ClipboardStore, EditorSession, SelectionStore } from '../../bridge'
import { useElementEditors } from '../elements/element-editors-context'
import type { ToolId } from '../tools/active-tool-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { useToolRegistry } from '../tools/tool-registry-context'
import { useElementKinds } from './element-kinds-context'
import { handleSelectionKey, type SelectionKeyContext } from './selection-key-actions'
import { handleSelectionTurnKey } from './selection-turn-key'
import { useWalkBesidePlan } from './use-walk-beside-plan'

interface SelectionKeyboardDeps {
  session: EditorSession
  selection: SelectionStore
  clipboard: ClipboardStore
  selectedIds: ReadonlySet<string>
  tool: ToolId
  // The floor the keyboard actions target (the active floor); null before any
  // floor is selected.
  activeFloorId: string | null
}

/**
 * Drops the selection whenever the editor changes to a tool other than Select that does not keep it.
 * Delete and Escape are editor-wide commands gated only on a non-empty selection, so a selection
 * that outlived the tool left them armed under the wall tool, where Backspace and Escape already
 * mean step back a segment and cancel the run. A tool that works on the selection says so in its
 * registry entry. Under any other, clearing the selection costs the user nothing.
 */
export function useSelectionScopedToSelectTool(tool: ToolId, selection: SelectionStore): void {
  const keepsSelection = useToolRegistry().tool(tool)?.keepsSelection === true
  // The plan mounts again when it comes back from the 3D view, which changes no tool.
  const toolRef = useRef(tool)
  useEffect(() => {
    const isLeft = toolRef.current !== tool
    toolRef.current = tool
    if (isLeft && tool !== 'select' && !keepsSelection) {
      selection.clear()
    }
  }, [tool, keepsSelection, selection])
}

// The turn keys, R and Shift+R, which a walk beside the plan keeps for itself.
function useSelectionTurnKey(
  session: EditorSession,
  selection: SelectionStore,
): (event: KeyboardEvent) => void {
  const editors = useElementEditors()
  const { show } = useToolFeedback()
  const walkRuns = useWalkBesidePlan()
  return useCallback(
    (event) => {
      if (walkRuns()) return
      const announce = (announcement: string): void => show({ announcement })
      handleSelectionTurnKey(event, { session, selection, editors, announce })
    },
    [session, selection, editors, show, walkRuns],
  )
}

/**
 * Binds the select-tool editing keystrokes to the window: the arrow keys move every
 * selected element whose kind can translate, R and Shift+R turn a lone element whose
 * editor entry can turn it, and the platform copy, cut, and paste shortcuts drive the
 * clipboard. Delete and Backspace belong to the delete-selection command, which owns
 * them editor-wide. Inert under any tool but `select`, and silent whenever the focused
 * control owns the key: inspector typing is untouched, and an arrow key roving the tools
 * panel moves between chips rather than shifting the plan.
 */
export function useSelectionKeyboard(deps: SelectionKeyboardDeps): void {
  const { session, selection, clipboard, selectedIds, tool, activeFloorId } = deps
  const kinds = useElementKinds()
  const handleTurnKey = useSelectionTurnKey(session, selection)
  useSelectionScopedToSelectTool(tool, selection)
  useEffect(() => {
    if (tool !== 'select') {
      return undefined
    }
    const ctx: SelectionKeyContext = {
      session,
      selection,
      clipboard,
      selectedIds,
      kinds,
      activeFloorId,
    }
    const listener = (event: KeyboardEvent): void => {
      handleSelectionKey(event, ctx)
      handleTurnKey(event)
    }
    window.addEventListener('keydown', listener)
    return () => {
      window.removeEventListener('keydown', listener)
    }
  }, [session, selection, clipboard, selectedIds, kinds, handleTurnKey, tool, activeFloorId])
}
