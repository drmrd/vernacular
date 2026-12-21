import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import { createElementKindRegistry, translateElements } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { testElementKind } from '../../core/elements/element-kind-test-support'
import {
  buildEditorWithSelectedWall,
  firstWall,
  mountSelectionKeyboard,
  pressKey,
} from './selection-keyboard-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('nudging a selection with the arrow keys', () => {
  it('leaves the selection alone when the arrow key is aimed at a control', () => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor)
    const before = firstWall(editor)

    const toolButton = document.createElement('button')
    document.body.appendChild(toolButton)
    toolButton.focus()
    toolButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    toolButton.remove()

    expect(firstWall(editor)).toEqual(before)
  })

  it('still nudges when the arrow key lands on the drawing surface', () => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor)
    const before = firstWall(editor)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))

    expect(firstWall(editor)).not.toEqual(before)
  })

  it.each([
    { key: 'ArrowRight', dx: 100, dy: 0 },
    { key: 'ArrowLeft', dx: -100, dy: 0 },
    { key: 'ArrowUp', dx: 0, dy: 100 },
    { key: 'ArrowDown', dx: 0, dy: -100 },
  ])('$key moves both ends of the wall by ($dx, $dy)', ({ key, dx, dy }) => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor)

    pressKey(key)

    expect(firstWall(editor)).toMatchObject({
      start: { x: dx, y: dy },
      end: { x: 500 + dx, y: dy },
    })
  })

  it('moves the wall by a coarse step when shift is held', () => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor)

    pressKey('ArrowRight', { shiftKey: true })

    expect(firstWall(editor)).toMatchObject({ start: { x: 1000, y: 0 }, end: { x: 1500, y: 0 } })
  })

  it('records one dispatch per press, so two undo steps return the wall to where it was', () => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor)
    const before = firstWall(editor)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    pressKey('ArrowRight')
    pressKey('ArrowRight')

    expect(dispatch).toHaveBeenCalledTimes(2)
    editor.session.undo()
    editor.session.undo()
    expect(firstWall(editor)).toEqual(before)
  })

  it('dispatches nothing when nothing is selected', () => {
    const editor = buildEditorWithSelectedWall()
    editor.selection.clear()
    mountSelectionKeyboard(editor)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    pressKey('ArrowRight')

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('prevents the default of an arrow key that moved the wall', () => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor)

    const event = pressKey('ArrowRight')

    expect(event.defaultPrevented).toBe(true)
  })

  it('ignores a key that is no shortcut, and leaves its default alone', () => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    const event = pressKey('a')

    expect(dispatch).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it('still nudges before any floor is active, when the project has one floor', () => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor, { activeFloorId: null })

    pressKey('ArrowRight')

    expect(firstWall(editor)).toMatchObject({ start: { x: 100, y: 0 }, end: { x: 600, y: 0 } })
  })

  it('moves an element of a kind of the mounted registry that can move', () => {
    const editor = buildEditorWithSelectedWall()
    const kinds = createElementKindRegistry([
      testElementKind({ id: 'weathervane', translate: (project) => project }),
    ])
    editor.selection.setSelection([elementRefOf('weathervane:rooster')])
    mountSelectionKeyboard(editor, { kinds })
    const dispatch = vi
      .spyOn(editor.session, 'dispatch')
      .mockImplementation(() => ({ status: 'unchanged' }))

    pressKey('ArrowRight')

    expect(dispatch).toHaveBeenCalledWith(
      translateElements([elementRefOf('weathervane:rooster')], { x: 100, y: 0 }),
    )
  })
})
