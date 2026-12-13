import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'
import { createClipboardStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { useSelectionKeyboard } from './use-selection-keyboard'
import {
  buildEditorWithSelectedWall,
  mountKeyboardOwners,
  mountSelectionKeyboard,
  pressKey,
} from './selection-keyboard-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('leaving the select tool', () => {
  it('drops the selection, so the editor-wide Delete cannot fire under a placement tool', () => {
    const editor = buildEditorWithSelectedWall()
    const clipboard = createClipboardStore()
    const { rerender } = renderHook(
      ({ tool }: { tool: ToolId }) =>
        useSelectionKeyboard({
          session: editor.session,
          selection: editor.selection,
          clipboard,
          selectedIds: editor.selection.getSelectedIds(),
          tool,
          activeFloorId: editor.floorId,
          furniture: [],
        }),
      { initialProps: { tool: 'select' as ToolId } },
    )
    expect(editor.selection.getSelectedIds().size).toBe(1)

    rerender({ tool: 'draw-wall' })

    expect(editor.selection.getSelectedIds().size).toBe(0)
  })
})

describe('deleting a selection from the keyboard', () => {
  it('records one history entry per Delete, so a single undo restores the wall', () => {
    const editor = buildEditorWithSelectedWall()
    mountKeyboardOwners(editor)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }))

    expect(editor.session.getSceneGraph().walls).toHaveLength(0)

    editor.session.undo()

    expect(editor.session.getSceneGraph().walls).toHaveLength(1)
  })
})

describe('listening for the arrow keys', () => {
  it('dispatches nothing when mounted under a tool other than select', () => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor, { tool: 'draw-wall' })
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    pressKey('ArrowRight')

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('stops listening once the tool changes from select to another tool', () => {
    const editor = buildEditorWithSelectedWall()
    const { rerender } = mountSelectionKeyboard(editor)
    rerender({ tool: 'draw-wall' })
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    pressKey('ArrowRight')

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('stops listening once the hook unmounts', () => {
    const editor = buildEditorWithSelectedWall()
    const { unmount } = mountSelectionKeyboard(editor)
    unmount()
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    pressKey('ArrowRight')

    expect(dispatch).not.toHaveBeenCalled()
  })
})
