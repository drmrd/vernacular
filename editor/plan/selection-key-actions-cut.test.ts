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
import {
  SEVERAL_STORIES_NOTICE,
  UPPER_WALL_AND_DOOR,
  buildEditorOfTwoStories,
} from './clipboard-test-support'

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

function copyWallToNewClipboard(editor: Editor) {
  const { clipboard } = pressOn(editor, 'c')
  return { clipboard, earlier: clipboard.read() }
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

  it('removes a wall that is not on the active floor from the floor it stands on', () => {
    const editor = buildEditorWithSelectedWall()
    editor.session.dispatch(addFloor('Upper'))
    const upperFloorId = editor.session.getProject().floors[1]!.id
    const wallRef = elementRefOf(`${WALL_NODE_PREFIX}${firstWall(editor).id}`)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    cut(editor, { activeFloorId: upperFloorId })

    expect(dispatch).toHaveBeenCalledWith(removeElements([wallRef]))
    expect(floorOf(editor).walls).toEqual([])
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
})

describe('cutting from a story of the selection', () => {
  afterEach(restoreSystemClipboard)

  it('replaces the earlier copy on both clipboards when the wall is not on the active floor', () => {
    const editor = buildEditorWithSelectedWall()
    const system = stubSystemClipboard()
    const { clipboard, earlier } = copyWallToNewClipboard(editor)
    system.writeText.mockClear()
    editor.session.dispatch(addFloor('Upper'))
    const upperFloorId = editor.session.getProject().floors[1]!.id

    cut(editor, { activeFloorId: upperFloorId, clipboard })

    expect(earlier).toBeDefined()
    expect(clipboard.read()).not.toBe(earlier)
    expect(clipboard.read()).toEqual(earlier)
    expect(system.writeText).toHaveBeenCalledTimes(1)
  })

  it('cuts a wall and its door from the upper floor in one step that one undo takes back', () => {
    const editor = buildEditorOfTwoStories(...UPPER_WALL_AND_DOOR)
    const before = structuredClone(editor.session.getProject().floors[1]!)

    const { clipboard } = pressOn(editor, 'x')

    expect(clipboard.read()?.walls).toEqual(before.walls)
    expect(clipboard.read()?.openings).toEqual(before.openings)
    expect(editor.session.getProject().floors[1]!.walls).toEqual([])
    expect(editor.session.getProject().floors[1]!.openings).toEqual([])
    editor.session.undo()
    expect(editor.session.getProject().floors[1]).toEqual(before)
    expect(editor.session.canUndo()).toBe(false)
  })

  it('shows no notice for a cut that leaves nothing out', () => {
    const editor = buildEditorOfTwoStories(...UPPER_WALL_AND_DOOR)
    const showRefusal = vi.fn()

    const { clipboard } = pressOn(editor, 'x', { showRefusal })

    expect(clipboard.read()).toBeDefined()
    expect(showRefusal).not.toHaveBeenCalled()
  })

  it('cuts nothing from walls of two stories and says why', () => {
    const editor = buildEditorOfTwoStories('wall:ground-wall')
    const { clipboard, earlier } = copyWallToNewClipboard(editor)
    const system = stubSystemClipboard()
    editor.selection.setSelection(['wall:ground-wall', 'wall:upper-wall'].map(elementRefOf))
    const selected = editor.selection.getSelectedElements()
    const dispatch = vi.spyOn(editor.session, 'dispatch')
    const showRefusal = vi.fn()

    pressOn(editor, 'x', { clipboard, showRefusal })

    expect(showRefusal).toHaveBeenCalledWith(SEVERAL_STORIES_NOTICE)
    expect(earlier).toBeDefined()
    expect(clipboard.read()).toBe(earlier)
    expect(system.writeText).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
    expect(editor.selection.getSelectedElements()).toEqual(selected)
  })

  it.each([
    [['furniture:chair'], '1 selected element cannot be cut and stays in place.'],
    [['furniture:chair', 'stair:stair'], '2 selected elements cannot be cut and stay in place.'],
  ])('cuts the wall and keeps %j in place and selected', (others, notice) => {
    const editor = buildEditorOfTwoStories('wall:ground-wall', ...others)
    const showRefusal = vi.fn()

    pressOn(editor, 'x', { showRefusal })

    const { floors, stairs } = editor.session.getProject()
    expect(floors[0]!.walls).toEqual([])
    expect(floors[0]!.furniture).toHaveLength(1)
    expect(stairs).toHaveLength(1)
    expect(editor.selection.getSelectedElements()).toEqual(others.map(elementRefOf))
    expect(showRefusal).toHaveBeenCalledWith(notice)
  })
})
