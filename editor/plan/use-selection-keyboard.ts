import { useCallback, useEffect, useRef } from 'react'
import type { ClipboardStore, EditorSession, SelectionStore } from '../../bridge'
import { useElementEditors } from '../elements/element-editors-context'
import type { ToolId } from '../tools/active-tool-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { useElementKinds } from './element-kinds-context'
import { handleSelectionKey, type SelectionKeyContext } from './selection-key-actions'
import { handleSelectionTurnKey, type TurnRun } from './selection-turn-key'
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

// The turn keys, R and Shift+R, which a walk beside the plan keeps for itself.
function useSelectionTurnKey(
  session: EditorSession,
  selection: SelectionStore,
): (event: KeyboardEvent) => void {
  const editors = useElementEditors()
  const { show } = useToolFeedback()
  const walkRuns = useWalkBesidePlan()
  const runRef = useRef<TurnRun | null>(null)
  return useCallback(
    (event) => {
      if (walkRuns()) return
      const announce = (announcement: string): void => show({ announcement })
      const showRefusal = (notice: string): void => show({ notice })
      handleSelectionTurnKey(event, { session, selection, editors, announce, showRefusal, runRef })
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
  const { show } = useToolFeedback()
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
      showRefusal: (notice) => show({ notice }),
    }
    const listener = (event: KeyboardEvent): void => {
      handleSelectionKey(event, ctx)
      handleTurnKey(event)
    }
    window.addEventListener('keydown', listener)
    return () => {
      window.removeEventListener('keydown', listener)
    }
  }, [session, selection, clipboard, selectedIds, kinds, handleTurnKey, show, tool, activeFloorId])
}
