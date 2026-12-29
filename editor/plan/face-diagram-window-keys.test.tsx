import { act, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  FOUR_CORNERS,
  SECOND,
  THREE_CORNERS,
  bandEdge,
  bandShape,
  cornerHandle,
  edgeAfterCorner,
  focus,
  mountDiagram,
  pointer,
  pressOnHandle,
  restoreDrawingBox,
  stubDrawingBox,
  type Shape,
} from './face-diagram-test-support'
import { buildEditorWithSelectedWall, mountKeyboardOwners } from './selection-keyboard-test-support'

beforeEach(stubDrawingBox)
afterEach(restoreDrawingBox)

const ARROWS = '{ArrowLeft}{ArrowRight}{ArrowRight}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowDown}'

/** The diagram beside a plan with a selected wall, under the keys of the whole editor. */
function mountBesideSelectedWall(shape: Shape) {
  const editor = buildEditorWithSelectedWall()
  mountKeyboardOwners(editor)
  const walls = () => editor.session.getProject().floors[0]!.walls
  const before = walls()
  return {
    ...mountDiagram(shape),
    walls,
    before,
    selected: () => editor.selection.getSelectedIds().size,
  }
}

describe('the keys that a face diagram answers, with a wall selected', () => {
  it('keeps the wall on Delete at a corner, which the plan takes away from the body', async () => {
    const diagram = mountBesideSelectedWall(FOUR_CORNERS)

    await pressOnHandle(diagram, cornerHandle(2), '{Delete}')

    expect(diagram.onChange).toHaveBeenCalledTimes(1)
    expect(diagram.walls()).toEqual(diagram.before)
    fireEvent.keyDown(document.body, { key: 'Delete' })
    expect(diagram.walls()).toEqual([])
  })

  it.each(['{Delete}', '{Backspace}'])('keeps the wall on %s at a corner of three', async (key) => {
    const diagram = mountBesideSelectedWall(THREE_CORNERS)

    await pressOnHandle(diagram, cornerHandle(2), key)

    expect(diagram.walls()).toEqual(diagram.before)
  })

  it.each(['{Delete}', '{Backspace}'])('keeps the wall on %s at an edge', async (key) => {
    const diagram = mountBesideSelectedWall(THREE_CORNERS)
    await edgeAfterCorner(diagram, 1)

    await diagram.user.keyboard(key)

    expect(diagram.walls()).toEqual(diagram.before)
  })

  it.each(['{Delete}', '{Backspace}'])('keeps the wall on %s at an edge of a band', async (key) => {
    const diagram = mountBesideSelectedWall(bandShape())

    await pressOnHandle(diagram, bandEdge('top'), key)

    expect(diagram.walls()).toEqual(diagram.before)
  })

  it('does not move the wall with the arrows at a corner', async () => {
    const diagram = mountBesideSelectedWall(THREE_CORNERS)

    await pressOnHandle(diagram, cornerHandle(2), ARROWS)

    expect(diagram.onChange).toHaveBeenCalledTimes(7)
    expect(diagram.walls()).toEqual(diagram.before)
  })

  it.each(['bottom', 'left'] as const)(
    'does not move the wall with the arrows at the %s edge of a band',
    async (name) => {
      const diagram = mountBesideSelectedWall(bandShape())

      await pressOnHandle(diagram, bandEdge(name), ARROWS)

      expect(diagram.onChange).toHaveBeenCalled()
      expect(diagram.walls()).toEqual(diagram.before)
    },
  )

  it('keeps the selection on Escape during a drag', async () => {
    const diagram = mountBesideSelectedWall(THREE_CORNERS)
    const handle = cornerHandle(2)
    pointer.down(handle, SECOND)
    pointer.move(handle, { x: 2000, y: 1500 })

    await diagram.user.keyboard('{Escape}')
    pointer.up(handle, { x: 2000, y: 1500 })

    expect(diagram.selected()).toBe(1)
    expect(diagram.onChange).not.toHaveBeenCalled()
  })

  it('leaves Escape with no drag to the editor, which clears the selection', async () => {
    const diagram = mountBesideSelectedWall(THREE_CORNERS)

    await pressOnHandle(diagram, cornerHandle(2), '{Escape}')

    expect(diagram.selected()).toBe(0)
  })
})

describe('a change of the shape from outside, which takes away the focused handle', () => {
  it('leaves the focus on the last corner when an added corner is undone', async () => {
    const diagram = mountBesideSelectedWall(THREE_CORNERS)
    await edgeAfterCorner(diagram, 3)
    await diagram.user.keyboard('{Enter}')
    expect(cornerHandle(4)).toHaveFocus()

    diagram.changeFromOutside(THREE_CORNERS)

    expect(cornerHandle(3)).toHaveFocus()
    await diagram.user.keyboard('{Delete}')
    expect(diagram.walls()).toEqual(diagram.before)
  })

  it('leaves the focus on the last corner when the focused edge goes', async () => {
    const diagram = mountBesideSelectedWall(FOUR_CORNERS)
    await edgeAfterCorner(diagram, 4)

    diagram.changeFromOutside(THREE_CORNERS)

    expect(cornerHandle(3)).toHaveFocus()
  })

  it('leaves the focus on an edge of the band when an outline turns back into one', async () => {
    const diagram = mountBesideSelectedWall(FOUR_CORNERS)
    focus(cornerHandle(4))

    diagram.changeFromOutside(bandShape())

    expect(bandEdge('right')).toHaveFocus()
    await diagram.user.keyboard('{Delete}')
    expect(diagram.walls()).toEqual(diagram.before)
  })

  it('takes no focus when the handle had lost it before', () => {
    const diagram = mountBesideSelectedWall(FOUR_CORNERS)
    const handle = cornerHandle(4)
    focus(handle)
    act(() => handle.blur())

    diagram.changeFromOutside(THREE_CORNERS)

    expect(document.body).toHaveFocus()
  })
})
