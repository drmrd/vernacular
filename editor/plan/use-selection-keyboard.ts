import { useEffect } from 'react'
import type { ClipboardStore, EditorSession, SelectionStore } from '../../bridge'
import { useElementEditors } from '../elements/element-editors-context'
import type { ToolId } from '../tools/active-tool-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { useElementKinds } from './element-kinds-context'
import { handleSelectionKey, type SelectionKeyContext } from './selection-key-actions'
import { handleSelectionTurnKey, type SelectionTurnContext } from './selection-turn-key'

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
 * Drops the selection whenever the editor leaves the select tool. Delete and Escape
 * are editor-wide commands gated only on a non-empty selection, so a selection that
 * outlived the tool left them armed under the wall tool, where Backspace and Escape
 * already mean step back a segment and cancel the run. Nothing off the select tool
 * acts on a selection, so clearing it costs the user nothing.
 */
function useSelectionScopedToSelectTool(tool: ToolId, selection: SelectionStore): void {
  useEffect(() => {
    if (tool !== 'select') {
      selection.clear()
    }
  }, [tool, selection])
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
  const editors = useElementEditors()
  const { show } = useToolFeedback()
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
    const turnCtx: SelectionTurnContext = {
      session,
      selection,
      editors,
      announce: (announcement) => show({ announcement }),
    }
    const listener = (event: KeyboardEvent): void => {
      handleSelectionKey(event, ctx)
      handleSelectionTurnKey(event, turnCtx)
    }
    window.addEventListener('keydown', listener)
    return () => {
      window.removeEventListener('keydown', listener)
    }
  }, [session, selection, clipboard, selectedIds, kinds, editors, show, tool, activeFloorId])
}
