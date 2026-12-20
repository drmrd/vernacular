import { describe, expect, it, vi } from 'vitest'
import { createSelectionStore } from '../../bridge'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { createEditorSession } from '../../session/testing'
import { pressOn, type Editor } from './selection-keyboard-test-support'

function editorWithSelectedSouthWall(): Editor {
  const session = createEditorSession(houseProject(houseFloor([southBay()])))
  const selection = createSelectionStore()
  selection.setSelection([elementRefOf('wall:south')])
  return { session, selection, floorId: 'ground' }
}

function storedBayIds(editor: Editor): string[] {
  return (editor.session.getProject().floors[0]?.bays ?? []).map(({ id }) => id)
}

describe('pasting a wall that carries a bay', () => {
  it('selects the pasted bay with the pasted wall', async () => {
    const editor = editorWithSelectedSouthWall()
    const { clipboard } = pressOn(editor, 'c')
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    pressOn(editor, 'v', { clipboard })

    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1))
    const [pastedBayId] = storedBayIds(editor).filter((id) => id !== 'bay-1')
    const selected = editor.selection.getSelectedElements()
    expect(storedBayIds(editor)).toHaveLength(2)
    expect(selected.map(({ kind }) => kind).sort()).toEqual(['bay', 'wall'])
    expect(selected).toContainEqual({ kind: 'bay', id: pastedBayId })
  })

  it('leaves the bay that was copied out of the selection', async () => {
    const editor = editorWithSelectedSouthWall()
    const { clipboard } = pressOn(editor, 'c')
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    pressOn(editor, 'v', { clipboard })

    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1))
    expect(editor.selection.getSelectedElements()).not.toContainEqual({ kind: 'bay', id: 'bay-1' })
  })
})

describe('cutting a wall that carries a bay', () => {
  it('removes the bay with the wall', () => {
    const editor = editorWithSelectedSouthWall()

    pressOn(editor, 'x')

    expect(storedBayIds(editor)).toEqual([])
  })
})
