import { describe, expect, it, vi } from 'vitest'
import {
  addChimney,
  createChimney,
  createElementKindRegistry,
  createFurnitureInstance,
  placeFurniture,
  translateElements,
  WALL_NODE_PREFIX,
  type ElementKindRegistry,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { testElementKind } from '../../core/elements/element-kind-test-support'
import { handleSelectionKey } from './selection-key-actions'
import {
  buildEditorWithSelectedWallDoorAndDimension,
  buildEditorWithSelectedWall,
  firstWall,
  keyContextOf,
  type Editor,
} from './selection-keyboard-test-support'

interface PressOptions {
  shiftKey?: boolean
  kinds?: ElementKindRegistry
}

function press(
  editor: Editor,
  key: string,
  { shiftKey = false, kinds }: PressOptions = {},
): KeyboardEvent {
  const context = kinds === undefined ? keyContextOf(editor) : keyContextOf(editor, { kinds })
  const event = new KeyboardEvent('keydown', { key, shiftKey, cancelable: true })
  handleSelectionKey(event, context)
  return event
}

function selectWallSofaAndChimney(editor: Editor): string[] {
  const { session, selection, floorId } = editor
  session.dispatch(
    placeFurniture(
      floorId,
      createFurnitureInstance({
        id: 'sofa',
        assetRef: { scope: 'user', contentHash: 'h' },
        position: { x: 1000, y: 1000 },
        footprint: { width: 1800, depth: 900 },
      }),
    ),
  )
  session.dispatch(
    addChimney(createChimney({ id: 'stack', position: { x: 200, y: 200 }, baseFloorId: floorId })),
  )
  const keys = [`${WALL_NODE_PREFIX}${firstWall(editor).id}`, 'furniture:sofa', 'chimney:stack']
  selection.setSelection(keys.map(elementRefOf))
  return keys
}

describe('nudging a selection through the element move command', () => {
  it('moves the wall, the furniture, and the chimney in one command', () => {
    const editor = buildEditorWithSelectedWall()
    const keys = selectWallSofaAndChimney(editor)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    press(editor, 'ArrowRight')

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith(
      translateElements(keys.map(elementRefOf), { x: 100, y: 0 }),
    )
  })

  it.each([
    { key: 'ArrowRight', shiftKey: true, delta: { x: 1000, y: 0 } },
    { key: 'ArrowLeft', shiftKey: false, delta: { x: -100, y: 0 } },
    { key: 'ArrowUp', shiftKey: false, delta: { x: 0, y: 100 } },
    { key: 'ArrowDown', shiftKey: true, delta: { x: 0, y: -1000 } },
  ])('moves by $delta for $key with shift $shiftKey', ({ key, shiftKey, delta }) => {
    const editor = buildEditorWithSelectedWall()
    const wall = elementRefOf(`${WALL_NODE_PREFIX}${firstWall(editor).id}`)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    press(editor, key, { shiftKey })

    expect(dispatch).toHaveBeenCalledWith(translateElements([wall], delta))
  })

  it('names the wall only when the selection holds a wall and an opening on it', () => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()
    const wallKey = `${WALL_NODE_PREFIX}${firstWall(editor).id}`
    editor.selection.setSelection([wallKey, 'opening:door-1'].map(elementRefOf))
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    press(editor, 'ArrowRight')

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith(
      translateElements([elementRefOf(wallKey)], { x: 100, y: 0 }),
    )
  })

  it.each([
    { what: 'one opening', keys: ['opening:door-1'] },
    { what: 'rooms only', keys: ['room:parlor', 'room:hall'] },
  ])('dispatches nothing for a selection of $what', ({ keys }) => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()
    editor.selection.setSelection(keys.map(elementRefOf))
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    const event = press(editor, 'ArrowRight')

    expect(dispatch).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it('moves nothing for an arrow key that a control has already used', () => {
    const editor = buildEditorWithSelectedWall()
    const dispatch = vi.spyOn(editor.session, 'dispatch')
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
    event.preventDefault()

    handleSelectionKey(event, keyContextOf(editor))

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('dispatches one move command for each press', () => {
    const editor = buildEditorWithSelectedWall()
    const wall = elementRefOf(`${WALL_NODE_PREFIX}${firstWall(editor).id}`)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    press(editor, 'ArrowRight')
    press(editor, 'ArrowUp')

    expect(dispatch).toHaveBeenCalledTimes(2)
    expect(dispatch).toHaveBeenNthCalledWith(1, translateElements([wall], { x: 100, y: 0 }))
    expect(dispatch).toHaveBeenNthCalledWith(2, translateElements([wall], { x: 0, y: 100 }))
  })

  it('dispatches nothing when no selected kind of the registry can move', () => {
    const editor = buildEditorWithSelectedWall()
    const kinds = createElementKindRegistry([testElementKind({ id: 'plaque' })])
    editor.selection.setSelection([elementRefOf('plaque:brass')])
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    press(editor, 'ArrowRight', { kinds })

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('names only the element of a kind of the registry that can move', () => {
    const editor = buildEditorWithSelectedWall()
    const kinds = createElementKindRegistry([
      testElementKind({ id: 'plaque' }),
      testElementKind({ id: 'sconce', translate: (project) => project }),
    ])
    editor.selection.setSelection(['plaque:brass', 'sconce:oil'].map(elementRefOf))
    // The session's own registry does not know the fake kinds, so the command is only recorded.
    const dispatch = vi
      .spyOn(editor.session, 'dispatch')
      .mockImplementation(() => ({ status: 'unchanged' }))

    press(editor, 'ArrowRight', { kinds })

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith(
      translateElements([elementRefOf('sconce:oil')], { x: 100, y: 0 }),
    )
  })
})
