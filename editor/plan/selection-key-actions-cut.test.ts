import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ClipboardStore } from '../../bridge'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  WALL_NODE_PREFIX,
  addFloor,
  addRoofs,
  createRoof,
  removeElements,
  type Roof,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  buildEditorWithSelectedWallDoorAndDimension,
  buildEditorWithSelectedWall,
  firstWall,
  pressOn,
  restoreSystemClipboard,
  stubSystemClipboard,
  type Editor,
} from './selection-keyboard-test-support'

interface CutOverrides {
  activeFloorId?: string
  clipboard?: ClipboardStore
}

function cut(editor: Editor, overrides: CutOverrides = {}) {
  const { context } = pressOn(editor, 'x', overrides)
  return context
}

function floorOf(editor: Editor) {
  return editor.session.getProject().floors[0]!
}

function addRoofTo(editor: Editor): Roof {
  const roof = createRoof({
    id: 'roof-1',
    edges: [{ start: { x: 0, y: 0 } }, { start: { x: 500, y: 0 } }, { start: { x: 500, y: 500 } }],
    pitch: 1,
    overhang: 300,
  })
  editor.session.dispatch(addRoofs(editor.floorId, [roof]))
  return roof
}

describe('cutting a selection through the element remove command', () => {
  it('removes the wall, its copied opening, and the dimension in one command', () => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()
    const wallId = firstWall(editor).id
    const { walls, openings, dimensions } = floorOf(editor)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    const { clipboard } = cut(editor)

    expect(clipboard.read()).toEqual({
      walls,
      openings,
      dimensions,
      source: { schemaVersion: CURRENT_SCHEMA_VERSION, schemaRevision: CURRENT_SCHEMA_REVISION },
    })
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith(
      removeElements(
        [`${WALL_NODE_PREFIX}${wallId}`, 'opening:door-1', 'dimension:dimension-1'].map(
          elementRefOf,
        ),
      ),
    )
  })

  it('leaves the roof in the document when a wall and a roof are selected', () => {
    const editor = buildEditorWithSelectedWall()
    const wallId = firstWall(editor).id
    const roof = addRoofTo(editor)
    editor.selection.setSelection(
      [`${WALL_NODE_PREFIX}${wallId}`, `roof:${roof.id}`].map(elementRefOf),
    )
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    cut(editor)

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith(
      removeElements([elementRefOf(`${WALL_NODE_PREFIX}${wallId}`)]),
    )
    expect(floorOf(editor).roofs).toEqual([roof])
  })

  it('dispatches nothing for a wall that is not on the active floor', () => {
    const editor = buildEditorWithSelectedWall()
    editor.session.dispatch(addFloor('Upper'))
    const upperFloorId = editor.session.getProject().floors[1]!.id
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    cut(editor, { activeFloorId: upperFloorId })

    expect(dispatch).not.toHaveBeenCalled()
    expect(floorOf(editor).walls).toHaveLength(1)
  })

  it('keeps an opening whose wall is not selected, because nothing was copied', () => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()
    editor.selection.setSelection([elementRefOf('opening:door-1')])
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    cut(editor)

    expect(dispatch).not.toHaveBeenCalled()
    expect(floorOf(editor).openings.map((opening) => opening.id)).toEqual(['door-1'])
    expect(editor.selection.getSelectedElements()).toEqual([elementRefOf('opening:door-1')])
  })

  it('removes the hosted door of a selected wall although the door is not selected', () => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()
    const wallId = firstWall(editor).id
    editor.selection.setSelection([elementRefOf(`${WALL_NODE_PREFIX}${wallId}`)])
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    cut(editor)

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith(
      removeElements([`${WALL_NODE_PREFIX}${wallId}`, 'opening:door-1'].map(elementRefOf)),
    )
    expect(floorOf(editor).openings).toEqual([])
  })

  it('writes no clipboard and dispatches nothing when only a roof is selected', () => {
    const editor = buildEditorWithSelectedWall()
    const roof = addRoofTo(editor)
    editor.selection.setSelection([elementRefOf(`roof:${roof.id}`)])
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    const { clipboard } = cut(editor)

    expect(clipboard.read()).toBeUndefined()
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('leaves the selection empty after a cut that removed something', () => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()

    cut(editor)

    expect(editor.selection.getSelectedIds().size).toBe(0)
  })
})

describe('cutting a selection that copies nothing', () => {
  afterEach(restoreSystemClipboard)

  function copyWallToNewClipboard(editor: Editor) {
    const { clipboard } = pressOn(editor, 'c')
    return { clipboard, earlier: clipboard.read() }
  }

  it('leaves the earlier copy on both clipboards when only an opening is selected', () => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()
    const wallRef = elementRefOf(`${WALL_NODE_PREFIX}${firstWall(editor).id}`)
    editor.selection.setSelection([wallRef])
    const system = stubSystemClipboard()
    const { clipboard, earlier } = copyWallToNewClipboard(editor)
    system.writeText.mockClear()
    editor.selection.setSelection([elementRefOf('opening:door-1')])
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    cut(editor, { clipboard })

    expect(earlier).toBeDefined()
    expect(clipboard.read()).toBe(earlier)
    expect(system.writeText).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('leaves the earlier copy on both clipboards when the wall is not on the active floor', () => {
    const editor = buildEditorWithSelectedWall()
    const system = stubSystemClipboard()
    const { clipboard, earlier } = copyWallToNewClipboard(editor)
    system.writeText.mockClear()
    editor.session.dispatch(addFloor('Upper'))
    const upperFloorId = editor.session.getProject().floors[1]!.id
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    cut(editor, { activeFloorId: upperFloorId, clipboard })

    expect(earlier).toBeDefined()
    expect(clipboard.read()).toBe(earlier)
    expect(system.writeText).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
  })
})
