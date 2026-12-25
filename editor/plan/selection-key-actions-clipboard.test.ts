import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ClipboardStore } from '../../bridge'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  WALL_NODE_PREFIX,
  addFloor,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  buildEditorWithoutFloor,
  buildEditorWithSelectedWallDoorAndDimension,
  buildEditorWithSelectedWall,
  firstWall,
  pressOn,
  restoreSystemClipboard,
  stubSystemClipboard,
} from './selection-keyboard-test-support'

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

    let clipboard: ClipboardStore | undefined
    const copy = () => {
      clipboard = pressOn(editor, 'c').clipboard
    }

    expect(copy).not.toThrow()
    expect(dispatch).not.toHaveBeenCalled()
    expect(clipboard?.read()).toBeUndefined()
  })

  it('writes a snapshot holding the selected wall when copying', () => {
    const editor = buildEditorWithSelectedWall()

    const { clipboard } = pressOn(editor, 'c')

    expect(clipboard.read()).toEqual({
      walls: [firstWall(editor)],
      openings: [],
      dimensions: [],
      source: { schemaVersion: CURRENT_SCHEMA_VERSION, schemaRevision: CURRENT_SCHEMA_REVISION },
    })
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
    editor.selection.setSelection([elementRefOf(`${WALL_NODE_PREFIX}${firstWall(editor).id}`)])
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
