import { describe, expect, it } from 'vitest'
import type { ClipboardStore } from '../../bridge'
import { addFloor, type Point } from '../../core'
import {
  buildEditorWithSelectedWall,
  pressOn,
  settlePendingPaste,
  type Editor,
} from './selection-keyboard-test-support'

async function paste(editor: Editor, clipboard: ClipboardStore, activeFloorId = editor.floorId) {
  pressOn(editor, 'v', { clipboard, activeFloorId })
  await settlePendingPaste()
}

/** An editor whose one wall, from the origin, is on the clipboard. */
function editorWithCopiedWall() {
  const editor = buildEditorWithSelectedWall()
  return { editor, clipboard: pressOn(editor, 'c').clipboard }
}

function wallStarts(editor: Editor, floorIndex = 0): Point[] {
  return editor.session.getProject().floors[floorIndex]!.walls.map((wall) => wall.start)
}

function diagonal(...distances: number[]): Point[] {
  return distances.map((distance) => ({ x: distance, y: distance }))
}

describe('pasting the same copy again through the selection key action', () => {
  it('lands each paste one step beyond the last copy', async () => {
    const { editor, clipboard } = editorWithCopiedWall()

    await paste(editor, clipboard)
    await paste(editor, clipboard)
    await paste(editor, clipboard)

    expect(wallStarts(editor)).toEqual(diagonal(0, 300, 600, 900))
  })

  it('lands two pastes apart when the second is pressed before the first has landed', async () => {
    const { editor, clipboard } = editorWithCopiedWall()
    const press = { clipboard, activeFloorId: editor.floorId }

    pressOn(editor, 'v', press)
    pressOn(editor, 'v', press)
    await settlePendingPaste()

    expect(wallStarts(editor)).toEqual(diagonal(0, 300, 600))
  })

  it('lands where an undone paste was', async () => {
    const { editor, clipboard } = editorWithCopiedWall()
    await paste(editor, clipboard)
    await paste(editor, clipboard)
    editor.session.undo()

    await paste(editor, clipboard)

    expect(wallStarts(editor)).toEqual(diagonal(0, 300, 600))
  })

  it('starts at one step on an empty floor, whatever was pasted on another floor', async () => {
    const { editor, clipboard } = editorWithCopiedWall()
    await paste(editor, clipboard)
    await paste(editor, clipboard)
    editor.session.dispatch(addFloor('Upper'))
    const upperFloorId = editor.session.getProject().floors[1]!.id

    await paste(editor, clipboard, upperFloorId)

    expect(wallStarts(editor, 1)).toEqual(diagonal(300))
  })
})
