import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Point } from '../../core'
import { ROOF_KIND_ID } from '../../core'
import {
  mountRoofsWithTestHandles,
  SECOND_ROOF_ID,
  SOUTH_CORNER,
} from './element-handles-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const SET_OUTLINE = 'floor/set-roof-outline'
const TRANSLATE = 'elements/translate'
const FIRST_MOVE: Point = { x: -300, y: -200 }
const SECOND_MOVE: Point = { x: -500, y: -100 }
const INSIDE_THE_ROOF: Point = { x: 5000, y: 3000 }
const FINGER = { pointerId: 1 }
const OTHER_FINGER = { pointerId: 2, isPrimary: false }
const LATER_TAP = { pointerId: 3 }
const SECOND_ROOF_CENTER: Point = { x: 25000, y: 3000 }
/** Close enough to the corner handle to grab it, at the fixed zoom of the plan. */
const NINETY_MM_OUT: Point = { x: 90, y: 0 }
const TWO_MM_MORE: Point = { x: 92, y: 0 }

describe('a drag of a handle while a second finger touches the plan', () => {
  it('belongs to the first finger: the second moves nothing and does not end the drag', () => {
    const { pressDown, touchDown, dragTo, release, dispatchedTypes, roofOutline, session } =
      mountRoofsWithTestHandles()
    const before = roofOutline()
    pressDown(SOUTH_CORNER, FINGER)
    dragTo(FIRST_MOVE, FINGER)

    touchDown(INSIDE_THE_ROOF, OTHER_FINGER)
    dragTo({ x: INSIDE_THE_ROOF.x + 50, y: INSIDE_THE_ROOF.y }, OTHER_FINGER)
    release({ x: INSIDE_THE_ROOF.x + 50, y: INSIDE_THE_ROOF.y }, OTHER_FINGER)

    expect(dispatchedTypes()).toEqual([SET_OUTLINE])
    expect(roofOutline().find((edge) => edge.id === 'south')?.start).toEqual(FIRST_MOVE)
    dragTo(SECOND_MOVE, FINGER)
    release(SECOND_MOVE, FINGER)
    expect(dispatchedTypes()).not.toContain(TRANSLATE)
    expect(roofOutline().find((edge) => edge.id === 'south')?.start).toEqual(SECOND_MOVE)
    act(() => void session.undo())
    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})

describe('a drag of a handle whose release never came', () => {
  it('ends with the primary press of another pointer, which selects what is under it', () => {
    const { pressDown, dragTo, touchDown, release, selection, roofOutline, session } =
      mountRoofsWithTestHandles()
    pressDown(SOUTH_CORNER, FINGER)
    dragTo(FIRST_MOVE, FINGER)

    touchDown(SECOND_ROOF_CENTER, LATER_TAP)
    release(SECOND_ROOF_CENTER, LATER_TAP)

    expect(selection.getSelectedElements()).toEqual([{ kind: ROOF_KIND_ID, id: SECOND_ROOF_ID }])
    expect(roofOutline().find((edge) => edge.id === 'south')?.start).toEqual(FIRST_MOVE)
    expect(session.canUndo()).toBe(true)
  })
})

describe('a drag of a handle that starts a little way off the handle', () => {
  it('moves the handle by what the pointer moves, with no jump to the pointer', () => {
    const { pressDown, dragTo, release, roofOutline } = mountRoofsWithTestHandles()

    pressDown(NINETY_MM_OUT)
    dragTo(TWO_MM_MORE)
    release(TWO_MM_MORE)

    const start = roofOutline().find((edge) => edge.id === 'south')!.start
    expect(start.x).toBe(2)
    expect(start.y).toBe(0)
  })

  it('sends nothing for a move that leaves the handle where it was', () => {
    const { pressDown, dragTo, release, dispatchedTypes, session } = mountRoofsWithTestHandles()

    pressDown(SOUTH_CORNER)
    dragTo(SOUTH_CORNER)
    release(SOUTH_CORNER)

    expect(dispatchedTypes()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })
})

describe('a drag of a handle that the system takes away', () => {
  it('is taken back, and a later move of the pointer changes nothing', () => {
    const { pressDown, dragTo, cancelAt, roofOutline, session } = mountRoofsWithTestHandles()
    const before = roofOutline()
    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)

    cancelAt(FIRST_MOVE)

    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
    dragTo(SECOND_MOVE)
    expect(roofOutline()).toEqual(before)
  })
})

describe('a drag of a handle whose button is no longer held', () => {
  it('ends with the first move that has no button down, as the release was lost', () => {
    const { pressDown, dragTo, moveTo, dispatchedTypes, roofOutline } = mountRoofsWithTestHandles()
    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)

    moveTo(SECOND_MOVE)

    expect(dispatchedTypes()).toEqual([SET_OUTLINE])
    expect(roofOutline().find((edge) => edge.id === 'south')?.start).toEqual(FIRST_MOVE)
  })
})
