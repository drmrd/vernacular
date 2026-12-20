import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { createSelectionStore } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { handleSelectionKey } from './selection-key-actions'
import { keyContextOf, type Editor } from './selection-keyboard-test-support'

const BAY = { kind: 'bay', id: 'bay-1' }
const STORED_POSITION = 4000

/** A wall that meets the south wall at `x`, so a bay cannot stand across it. */
function editorWithPartitionAt(x: number): Editor {
  const walls = [...houseWalls(), houseWall('partition', { x, y: 0 }, { x, y: 3000 })]
  const session = createEditorSession(houseProject(houseFloor([southBay()], { walls })))
  const selection = createSelectionStore()
  selection.select(BAY)
  return { session, selection, floorId: 'ground' }
}

function press(editor: Editor, key: string, shiftKey = false): void {
  handleSelectionKey(
    new KeyboardEvent('keydown', { key, shiftKey, cancelable: true }),
    keyContextOf(editor),
  )
}

function storedPosition(editor: Editor): number | undefined {
  return editor.session.getProject().floors[0]?.bays?.[0]?.position
}

describe('nudging a selected bay toward a wall that meets its host wall', () => {
  it('stops the bay flush with the junction when a coarse step would carry it across', () => {
    // The sample bay has its right edge at 5200; the junction at 5500 allows 300 more.
    const editor = editorWithPartitionAt(5500)

    press(editor, 'ArrowRight', true)

    expect(storedPosition(editor)).toBe(STORED_POSITION + 300)
  })

  it('stops the bay flush with the junction on its left', () => {
    // The left edge is at 2800 and the junction at 2500 allows 300 more.
    const editor = editorWithPartitionAt(2500)

    press(editor, 'ArrowLeft', true)

    expect(storedPosition(editor)).toBe(STORED_POSITION - 300)
  })
})
