import { afterEach, describe, expect, it, vi } from 'vitest'
import { createClipboardStore } from '../../bridge'
import { addFloor } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { handleSelectionKey, type SelectionKeyContext } from './selection-key-actions'
import {
  buildEditorWithoutFloor,
  buildEditorWithSelectedWallDoorAndDimension,
  buildEditorWithSelectedWall,
  firstWall,
  keyContextOf,
  restoreSystemClipboard,
  stubSystemClipboard,
  type Editor,
} from './selection-keyboard-test-support'

function pressOn(editor: Editor, key: string, overrides: Partial<SelectionKeyContext> = {}) {
  const clipboard = overrides.clipboard ?? createClipboardStore()
  const context = keyContextOf(editor, { ...overrides, clipboard })
  const event = new KeyboardEvent('keydown', { key, ctrlKey: true, cancelable: true })
  handleSelectionKey(event, context)
  return { event, clipboard }
}

describe('copying and pasting through the selection key action', () => {
  it('prevents the default, writes nothing, and dispatches nothing when copying an empty selection', () => {
    const editor = buildEditorWithSelectedWall()
    editor.selection.clear()
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    const { event, clipboard } = pressOn(editor, 'c')

    expect(event.defaultPrevented).toBe(true)
    expect(clipboard.read()).toBeUndefined()
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('writes nothing, dispatches nothing, and throws nothing when copying in a project with no floor', () => {
    const editor = buildEditorWithoutFloor()
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    const copy = () => pressOn(editor, 'c')

    expect(copy).not.toThrow()
    expect(dispatch).not.toHaveBeenCalled()
    expect(pressOn(editor, 'c').clipboard.read()).toBeUndefined()
  })

  it('writes a snapshot holding the selected wall when copying', () => {
    const editor = buildEditorWithSelectedWall()

    const { clipboard } = pressOn(editor, 'c')

    expect(clipboard.read()).toEqual({ walls: [firstWall(editor)], openings: [], dimensions: [] })
  })

  it('dispatches one paste and selects the pasted wall, opening, and dimension', async () => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()
    const { clipboard } = pressOn(editor, 'c')
    const originalIds = [firstWall(editor).id, 'door-1', 'dimension-1']
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    const { event } = pressOn(editor, 'v', { clipboard })

    expect(event.defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1))
    const pasted = editor.selection.getSelectedElements()
    expect(pasted.map((ref) => ref.kind)).toEqual(['wall', 'opening', 'dimension'])
    expect(pasted.map((ref) => ref.id).filter((id) => originalIds.includes(id))).toEqual([])
  })
})

describe('copying a selection that copies nothing', () => {
  afterEach(restoreSystemClipboard)

  it('leaves the earlier copy on both clipboards when only an opening is selected', () => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()
    editor.selection.setSelection([elementRefOf(`wall:${firstWall(editor).id}`)])
    const system = stubSystemClipboard()
    const { clipboard } = pressOn(editor, 'c')
    const earlier = clipboard.read()
    system.writeText.mockClear()
    editor.selection.setSelection([elementRefOf('opening:door-1')])

    pressOn(editor, 'c', { clipboard })

    expect(earlier).toBeDefined()
    expect(clipboard.read()).toBe(earlier)
    expect(system.writeText).not.toHaveBeenCalled()
  })

  it('leaves the earlier copy on both clipboards when the wall is not on the active floor', () => {
    const editor = buildEditorWithSelectedWall()
    const system = stubSystemClipboard()
    const { clipboard } = pressOn(editor, 'c')
    const earlier = clipboard.read()
    system.writeText.mockClear()
    editor.session.dispatch(addFloor('Upper'))
    const upperFloorId = editor.session.getProject().floors[1]!.id

    pressOn(editor, 'c', { clipboard, activeFloorId: upperFloorId })

    expect(earlier).toBeDefined()
    expect(clipboard.read()).toBe(earlier)
    expect(system.writeText).not.toHaveBeenCalled()
  })
})
