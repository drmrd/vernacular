import { act, cleanup, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pressEscape } from './plan-keyboard-test-support'
import {
  FIRST_ROOF_ID,
  FIXED_HANDLE_ID,
  mountRoofsWithTestHandles,
  SECOND_ROOF_ID,
  SOUTH_CORNER,
} from './element-handles-test-support'
import type { Point } from '../../core'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const SET_OUTLINE = 'floor/set-roof-outline'
const TRANSLATE = 'elements/translate'
/** The corners of the first roof, which the handles of the test editor sit on. */
const CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 10000, y: 6000 },
  { x: 0, y: 6000 },
]
const NORTH_CORNER: Point = { x: 10000, y: 6000 }
const INSIDE_THE_ROOF: Point = { x: 5000, y: 3000 }
const FIRST_MOVE: Point = { x: -300, y: -200 }
const SECOND_MOVE: Point = { x: -500, y: -100 }

function expectNear(actual: Point | undefined, expected: Point): void {
  expect(actual?.x).toBeCloseTo(expected.x, 3)
  expect(actual?.y).toBeCloseTo(expected.y, 3)
}

describe('the handles of the selected element on the plan', () => {
  it('are painted at the points of the element editor while one element is selected', async () => {
    const { paintedDots } = mountRoofsWithTestHandles()

    await waitFor(() => expect(paintedDots()).toEqual(expect.arrayContaining([...CORNERS])))
  })

  it('are not painted while two elements are selected', async () => {
    const { paintedDots, select } = mountRoofsWithTestHandles()
    await waitFor(() => expect(paintedDots()).toContainEqual(SOUTH_CORNER))

    select(FIRST_ROOF_ID, SECOND_ROOF_ID)

    await waitFor(() => expect(paintedDots()).not.toContainEqual(SOUTH_CORNER))
  })

  it('are not painted while a tool other than Select is armed, and come back with Select', async () => {
    const { paintedDots, chooseTool, select } = mountRoofsWithTestHandles()
    await waitFor(() => expect(paintedDots()).toContainEqual(SOUTH_CORNER))

    await chooseTool('Roof')
    select(FIRST_ROOF_ID)
    await waitFor(() => expect(paintedDots()).not.toContainEqual(SOUTH_CORNER))
    await chooseTool('Select')
    select(FIRST_ROOF_ID)

    await waitFor(() => expect(paintedDots()).toContainEqual(SOUTH_CORNER))
  })

  it('follow the element after a drag', async () => {
    const { paintedDots, pressDown, dragTo, release } = mountRoofsWithTestHandles()
    await waitFor(() => expect(paintedDots()).toContainEqual(SOUTH_CORNER))

    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)
    release(FIRST_MOVE)

    await waitFor(() => expect(paintedDots()).toContainEqual(FIRST_MOVE))
    expect(paintedDots()).not.toContainEqual(SOUTH_CORNER)
  })
})

describe('a drag that starts on a handle', () => {
  it('sends the command of the element editor for each move, built from the project at the press', () => {
    const { pressDown, dragTo, release, dispatchedTypes, roofOutline, calls } =
      mountRoofsWithTestHandles()

    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)
    dragTo(SECOND_MOVE)
    release(SECOND_MOVE)

    expect(new Set(dispatchedTypes())).toEqual(new Set([SET_OUTLINE]))
    expectNear(roofOutline().find((edge) => edge.id === 'south')?.start, SECOND_MOVE)
    expect(calls.southStartSeen.length).toBeGreaterThanOrEqual(2)
    for (const seen of calls.southStartSeen) expectNear(seen, SOUTH_CORNER)
  })

  it('leaves the other corners and the other roof as they were', () => {
    const { pressDown, dragTo, release, roofOutline } = mountRoofsWithTestHandles()
    const otherRoofBefore = roofOutline(SECOND_ROOF_ID)

    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)
    release(FIRST_MOVE)

    expect(roofOutline().map((edge) => edge.start)).toEqual([
      expect.objectContaining({ x: -300, y: -200 }),
      ...CORNERS.slice(1),
    ])
    expect(roofOutline(SECOND_ROOF_ID)).toEqual(otherRoofBefore)
  })

  it('does not also move the selection', () => {
    const { pressDown, dragTo, release, dispatchedTypes } = mountRoofsWithTestHandles()

    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)
    release(FIRST_MOVE)

    expect(dispatchedTypes()).not.toContain(TRANSLATE)
  })

  it('sends nothing when the element editor gives no command for the handle', () => {
    const { pressDown, dragTo, release, dispatchedTypes, session } = mountRoofsWithTestHandles()

    pressDown(NORTH_CORNER)
    dragTo({ x: 10500, y: 6500 })
    release({ x: 10500, y: 6500 })

    expect(FIXED_HANDLE_ID).toBe('north')
    expect(dispatchedTypes()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('is one undo step', () => {
    const { pressDown, dragTo, release, session, roofOutline } = mountRoofsWithTestHandles()
    const before = roofOutline()

    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)
    dragTo(SECOND_MOVE)
    dragTo(FIRST_MOVE)
    release(FIRST_MOVE)
    expect(roofOutline()).not.toEqual(before)
    act(() => void session.undo())

    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('makes no undo step when the pointer never moves', () => {
    const { pressDown, release, session, dispatchedTypes } = mountRoofsWithTestHandles()

    pressDown(SOUTH_CORNER)
    release(SOUTH_CORNER)

    expect(dispatchedTypes()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it.each([
    { held: 'without Shift', options: {} },
    { held: 'with Shift', options: { shiftKey: true } },
  ])('keeps the selection when the press is released in place $held', ({ options }) => {
    const { pressDown, release, selection, dispatchedTypes } = mountRoofsWithTestHandles()
    const before = [...selection.getSelectedIds()]

    pressDown(SOUTH_CORNER, options)
    release(SOUTH_CORNER, options)

    expect(before).toHaveLength(1)
    expect([...selection.getSelectedIds()]).toEqual(before)
    expect(dispatchedTypes()).toEqual([])
  })

  it('ends with the release, so a later move sends nothing', () => {
    const { pressDown, dragTo, release, moveTo, dispatchedTypes } = mountRoofsWithTestHandles()
    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)
    release(FIRST_MOVE)
    const sent = dispatchedTypes().length

    moveTo(SECOND_MOVE)

    expect(dispatchedTypes()).toHaveLength(sent)
  })
})

describe('a drag that starts on a handle and is cut short or never starts', () => {
  it('gives back the state at the press when Escape is pressed, and the rest of the drag sends nothing', async () => {
    const { pressDown, dragTo, release, session, roofOutline, dispatchedTypes } =
      mountRoofsWithTestHandles()
    const before = roofOutline()
    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)
    dragTo(SECOND_MOVE)
    expect(roofOutline()).not.toEqual(before)

    await pressEscape()
    const sent = dispatchedTypes().length
    dragTo(FIRST_MOVE)
    release(FIRST_MOVE)

    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
    expect(dispatchedTypes()).toHaveLength(sent)
  })

  it('ends with a pointer cancel, and a later move sends nothing', () => {
    const { pressDown, dragTo, cancelAt, session, roofOutline, dispatchedTypes } =
      mountRoofsWithTestHandles()
    const before = roofOutline()
    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)

    cancelAt(FIRST_MOVE)
    const sent = dispatchedTypes().length
    dragTo(SECOND_MOVE)

    expect(dispatchedTypes()).toHaveLength(sent)
    if (session.canUndo()) act(() => void session.undo())
    expect(roofOutline()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('starts nothing for a press with the secondary button', () => {
    const { pressDown, dragTo, release, dispatchedTypes, roofOutline } = mountRoofsWithTestHandles()
    const before = roofOutline()

    pressDown(SOUTH_CORNER, { button: 2 })
    dragTo(FIRST_MOVE, { button: 2 })
    release(FIRST_MOVE, { button: 2 })

    expect(dispatchedTypes()).not.toContain(SET_OUTLINE)
    expect(roofOutline()).toEqual(before)
  })

  it('starts nothing for a press while Space is held to pan', () => {
    const { pressDown, dragTo, release, holdSpace, releaseSpace, dispatchedTypes, roofOutline } =
      mountRoofsWithTestHandles()
    const before = roofOutline()

    holdSpace()
    pressDown(SOUTH_CORNER)
    dragTo(FIRST_MOVE)
    release(FIRST_MOVE)
    releaseSpace()

    expect(dispatchedTypes()).not.toContain(SET_OUTLINE)
    expect(roofOutline()).toEqual(before)
  })
})

describe('a drag that starts off every handle', () => {
  it('falls through to the move of the selection, which sends no handle command', () => {
    const { pressDown, dragTo, release, dispatchedTypes } = mountRoofsWithTestHandles()

    pressDown(INSIDE_THE_ROOF)
    dragTo({ x: INSIDE_THE_ROOF.x + 500, y: INSIDE_THE_ROOF.y })
    release({ x: INSIDE_THE_ROOF.x + 500, y: INSIDE_THE_ROOF.y })

    expect(dispatchedTypes()).toContain(TRANSLATE)
    expect(dispatchedTypes()).not.toContain(SET_OUTLINE)
  })
})
