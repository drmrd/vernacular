import { describe, expect, it, vi } from 'vitest'
import { translateElements } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { createSelectionStore } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { handleSelectionKey } from './selection-key-actions'
import { keyContextOf, type Editor } from './selection-keyboard-test-support'

const BAY = { kind: 'bay', id: 'bay-1' }
const FLOOR_ID = 'ground'
const STORED_POSITION = 4000

function editorWithSelectedBay(): Editor {
  const session = createEditorSession(houseProject(houseFloor([southBay()])))
  const selection = createSelectionStore()
  selection.select(BAY)
  return { session, selection, floorId: FLOOR_ID }
}

function press(editor: Editor, key: string, shiftKey = false): void {
  handleSelectionKey(
    new KeyboardEvent('keydown', { key, shiftKey, cancelable: true }),
    keyContextOf(editor),
  )
}

function storedBay(editor: Editor) {
  const bay = editor.session.getProject().floors[0]?.bays?.[0]
  if (bay === undefined) throw new Error('the house has no bay')
  return bay
}

describe('nudging a selected bay with the arrow keys', () => {
  it('moves the bay in one command', () => {
    const editor = editorWithSelectedBay()
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    press(editor, 'ArrowRight')

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith(translateElements([BAY], { x: 100, y: 0 }))
  })

  it('slides the bay along its host wall by a step, and by a coarse step with shift', () => {
    const editor = editorWithSelectedBay()

    press(editor, 'ArrowRight')
    expect(storedBay(editor).position).toBe(STORED_POSITION + 100)

    press(editor, 'ArrowLeft', true)
    expect(storedBay(editor).position).toBe(STORED_POSITION + 100 - 1000)
  })

  it('leaves the depth and the wall of the bay alone when a key points across the wall', () => {
    const editor = editorWithSelectedBay()
    const before = structuredClone(storedBay(editor))

    press(editor, 'ArrowUp')
    press(editor, 'ArrowDown', true)

    expect(storedBay(editor)).toEqual(before)
  })
})
