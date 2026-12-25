import { describe, expect, it, vi } from 'vitest'
import { WALL_NODE_PREFIX, addChimney, createChimney } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  buildEditorWithSelectedWall,
  firstWall,
  pressOn,
  type Editor,
} from './selection-keyboard-test-support'
import { NOTHING_TO_COPY_NOTICE } from './clipboard-test-support'

function wallsOf(editor: Editor) {
  return editor.session.getProject().floors[0]!.walls
}

/** Places a chimney, undoes the placement, and returns the key the selection still holds. */
function placeAndUndoChimney(editor: Editor): string {
  const position = { x: 1000, y: 1000 }
  const chimney = createChimney({ id: 'chimney-1', baseFloorId: editor.floorId, position })
  editor.session.dispatch(addChimney(chimney))
  editor.session.undo()
  return `chimney:${chimney.id}`
}

function select(editor: Editor, ...keys: string[]): void {
  editor.selection.setSelection(keys.map(elementRefOf))
}

function selectWallAndUndoneChimney(editor: Editor): void {
  const chimney = placeAndUndoChimney(editor)
  select(editor, chimney, `${WALL_NODE_PREFIX}${firstWall(editor).id}`)
}

describe('copying and cutting a selection that names removed elements', () => {
  it.each(['c', 'x'])(
    'keeps the earlier copy and shows no notice for Ctrl+%s after a paste is undone',
    async (key) => {
      const editor = buildEditorWithSelectedWall()
      const { clipboard } = pressOn(editor, 'c')
      const earlier = clipboard.read()
      pressOn(editor, 'v', { clipboard })
      await vi.waitFor(() => expect(wallsOf(editor)).toHaveLength(2))
      editor.session.undo()
      const showRefusal = vi.fn()

      pressOn(editor, key, { clipboard, showRefusal })

      expect(showRefusal).not.toHaveBeenCalled()
      expect(clipboard.read()).toBe(earlier)
    },
  )

  it('copies the wall and does not count an undone chimney as left out', () => {
    const editor = buildEditorWithSelectedWall()
    selectWallAndUndoneChimney(editor)
    const showRefusal = vi.fn()

    const { clipboard } = pressOn(editor, 'c', { showRefusal })

    expect(clipboard.read()?.walls).toEqual(wallsOf(editor))
    expect(showRefusal).not.toHaveBeenCalled()
  })

  it('cuts the wall and leaves nothing selected, not even an undone chimney', () => {
    const editor = buildEditorWithSelectedWall()
    selectWallAndUndoneChimney(editor)
    const showRefusal = vi.fn()

    pressOn(editor, 'x', { showRefusal })

    expect(wallsOf(editor)).toEqual([])
    expect(showRefusal).not.toHaveBeenCalled()
    expect(editor.selection.getSelectedElements()).toEqual([])
  })

  it('still says what can be copied for a room selected beside an undone chimney', () => {
    const editor = buildEditorWithSelectedWall()
    select(editor, placeAndUndoChimney(editor), 'room:record:parlor')
    const showRefusal = vi.fn()

    pressOn(editor, 'c', { showRefusal })

    expect(showRefusal).toHaveBeenCalledWith(NOTHING_TO_COPY_NOTICE)
  })
})
