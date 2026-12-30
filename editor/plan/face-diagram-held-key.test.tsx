import { act, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  FIRST,
  FOURTH,
  FOUR_CORNERS,
  SECOND,
  THIRD,
  THREE_CORNERS,
  cornerHandle,
  edgeAfterCorner,
  focus,
  mountDiagram,
  outlineShape,
  pointer,
  restoreDrawingBox,
  stubDrawingBox,
  type Shape,
} from './face-diagram-test-support'
import {
  outlineCornersOf,
  renderOnCeilingAreas,
} from '../elements/room/room-inspector-ceiling-areas-test-support'
import { addShape } from '../elements/wall/wall-inspector-areas-test-support'
import { installFakeClock, typingUser } from './live-field-test-support'
import { buildEditorWithSelectedWall, mountKeyboardOwners } from './selection-keyboard-test-support'

beforeEach(stubDrawingBox)
afterEach(restoreDrawingBox)

const FIFTH = { x: 200, y: 900 }
const FIVE_CORNERS = outlineShape(FIRST, SECOND, THIRD, FOURTH, FIFTH)

/** Sends a key to whatever has the focus: the press, and then the repeats of a key held down. */
function hold(key: string, repeats = 2): void {
  const send = (repeat: boolean) =>
    act(() => void fireEvent.keyDown(document.activeElement ?? document.body, { key, repeat }))
  send(false)
  for (let sent = 0; sent < repeats; sent += 1) send(true)
}

/** The diagram beside a plan with a selected wall, under the keys of the whole editor. */
function mountBesideSelectedWall(shape: Shape) {
  const editor = buildEditorWithSelectedWall()
  mountKeyboardOwners(editor)
  return { ...mountDiagram(shape), selected: () => editor.selection.getSelectedIds().size }
}

describe('a key held down on a face diagram', () => {
  it.each(['Delete', 'Backspace'])('removes one corner with %s', (key) => {
    const { onChange } = mountDiagram(FIVE_CORNERS)
    focus(cornerHandle(5))

    hold(key)

    expect(onChange.mock.calls).toEqual([[FOUR_CORNERS]])
  })

  it('adds one corner with Enter on an edge', async () => {
    const diagram = mountDiagram(THREE_CORNERS)
    await edgeAfterCorner(diagram, 1)

    hold('Enter')

    expect(diagram.onChange).toHaveBeenCalledTimes(1)
  })

  it('ends a drag with Escape and keeps the selection until a new press', () => {
    const diagram = mountBesideSelectedWall(THREE_CORNERS)
    const handle = cornerHandle(2)
    focus(handle)
    pointer.down(handle, SECOND)
    pointer.move(handle, { x: 2000, y: 1500 })

    hold('Escape')

    expect(diagram.onChange).not.toHaveBeenCalled()
    expect(diagram.selected()).toBe(1)
    hold('Escape', 0)
    expect(diagram.selected()).toBe(0)
  })

  it('goes on moving a corner with an arrow', () => {
    const { onChange } = mountDiagram(THREE_CORNERS)
    focus(cornerHandle(2))

    hold('ArrowRight')

    expect(onChange).toHaveBeenCalledTimes(3)
  })
})

describe('a key held down on the diagram of a ceiling', () => {
  installFakeClock()

  it('removes one corner of a panel with Delete', async () => {
    const { session } = await renderOnCeilingAreas()
    await addShape('Panel')
    focus(cornerHandle(1))
    await typingUser().tab()
    await typingUser().keyboard('{Enter}')
    expect(outlineCornersOf(session)).toHaveLength(5)

    hold('Delete')

    expect(outlineCornersOf(session)).toHaveLength(4)
  })
})
