import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addFloor, type Point } from '../../core'
import { UPPER_FLOOR_ID } from '../elements/roof/roof-tool-test-support'
import { SOUTH_CORNER, mountRoofsWithTestHandles } from './element-handles-test-support'
import { pressEscape } from './plan-keyboard-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const SET_OUTLINE = 'floor/set-roof-outline'
const FIRST_MOVE: Point = { x: -300, y: -200 }
const SECOND_MOVE: Point = { x: -500, y: -100 }

function southStart(roofOutline: () => { id: string; start: Point }[]): Point | undefined {
  return roofOutline().find((edge) => edge.id === 'south')?.start
}

function draggedSouthCorner() {
  const mounted = mountRoofsWithTestHandles({ upperFloor: true })
  const before = mounted.roofOutline()
  mounted.pressDown(SOUTH_CORNER)
  mounted.dragTo(FIRST_MOVE)
  return { ...mounted, before }
}

describe('a drag of a handle, before release', () => {
  it('gives the session the moved handle while the committed document keeps it', () => {
    const { session, roofOutline } = draggedSouthCorner()

    expect(southStart(roofOutline)).toEqual(FIRST_MOVE)
    const committed = session.getCommittedProject().floors[0]?.roofs?.[0]?.outline
    expect(committed?.find((edge) => edge.id === 'south')?.start).toEqual(SOUTH_CORNER)
  })

  it('moves the handle by the whole drag from the press at each step, not step on step', () => {
    const { dragTo, roofOutline } = draggedSouthCorner()

    dragTo(SECOND_MOVE)

    expect(southStart(roofOutline)).toEqual(SECOND_MOVE)
  })
})

describe('the end of a drag of a handle', () => {
  it('leaves exactly one history entry on release, which one undo takes back', () => {
    const { dragTo, release, session, dispatchedTypes, roofOutline, before } = draggedSouthCorner()
    dragTo(SECOND_MOVE)

    release(SECOND_MOVE)
    expect(dispatchedTypes()).toEqual([SET_OUTLINE])
    act(() => void session.undo())

    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('leaves no history entry when Escape ends it, even if the pointer is then released', async () => {
    const { release, session, dispatchedTypes, roofOutline, before } = draggedSouthCorner()

    await pressEscape()
    release(FIRST_MOVE)

    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
    expect(dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when the drag comes back to the press before release', () => {
    const { dragTo, release, session, dispatchedTypes, roofOutline, before } = draggedSouthCorner()

    dragTo(SOUTH_CORNER)
    release(SOUTH_CORNER)

    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
    expect(dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when another tool becomes the active one', () => {
    const { changeTool, release, session, roofOutline, before } = draggedSouthCorner()

    changeTool('draw-wall')
    release(FIRST_MOVE)

    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the active floor changes', () => {
    const { changeActiveFloor, release, session, roofOutline, before } = draggedSouthCorner()

    changeActiveFloor(UPPER_FLOOR_ID)
    expect(roofOutline()).toEqual(before)
    release(FIRST_MOVE)

    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the plan unmounts, so a later edit commits none of the drag', () => {
    const { session, roofOutline, before } = draggedSouthCorner()

    cleanup()

    expect(roofOutline()).toEqual(before)
    session.dispatch(addFloor('Attic'))
    session.undo()
    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})
