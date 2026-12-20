import { act, cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { exampleBuildingWalls } from '../../../core/porch/porch-inside-corner-samples-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { pressOnHandle } from './porch-handle-keys-test-support'
import {
  sortedCornersOf,
  sortedPoints,
  wrapAroundCorners,
  wrapAroundWithFlight,
  wrapAroundWithShortWestArm,
} from './porch-handles-inside-corners-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const HANDLE_PROXY = /(corner|edge)( \d+)? of Porch 1$/
const STEP_MM = 100
const SHIFT_STEP_MM = 1000
const INSIDE_THE_HOUSE = 'A porch cannot stand inside the house'

function mountWrapAround(porch = wrapAroundWithFlight()) {
  return mountSelectedPorch(porch, { walls: exampleBuildingWalls() })
}

function handleNames(): string[] {
  return screen
    .queryAllByRole('button', { name: HANDLE_PROXY })
    .map((button) => button.getAttribute('aria-label') ?? '')
}

function expectFlightsOnTheOutline(stored: ReturnType<typeof wrapAroundWithFlight>): void {
  const edgeIds = stored.outline.map((edge) => edge.id)
  expect(stored.steps.length).toBeGreaterThan(0)
  for (const flight of stored.steps) expect(edgeIds).toContain(flight.edgeId)
}

describe('the proxies of the handles of a selected porch that wraps a corner of the house', () => {
  it('are twelve buttons, named by the compass side of the edge or corner and the porch', () => {
    mountWrapAround()

    const names = handleNames()

    expect(names).toHaveLength(12)
    expect(names).toEqual(
      expect.arrayContaining([
        'South edge of Porch 1',
        'East edge of Porch 1',
        'North edge of Porch 1',
        'West edge of Porch 1',
        'Southwest corner of Porch 1',
        'Southeast corner of Porch 1',
        'Northwest corner of Porch 1',
        'Northeast inside corner of Porch 1',
      ]),
    )
  })

  it('stand in one application element named by the porch, described by the keys that move them', () => {
    mountWrapAround()

    const application = screen.getByRole('application', { name: 'Handles of Porch 1' })

    const buttons = within(application).getAllByRole('button', { name: HANDLE_PROXY })
    expect(buttons).toHaveLength(12)
    for (const button of buttons) {
      expect(button).toHaveAccessibleDescription('Arrow keys move it, with Shift by more')
    }
  })
})

describe('an arrow key on the proxy of a handle of the wrap-around porch', () => {
  it('moves the south edge 100 mm as one command, with the steps fitted to the new outline', async () => {
    const { dispatched, storedPorch } = mountWrapAround()

    await pressOnHandle('South edge', 'ArrowDown')

    expect(dispatched().map((command) => command.type)).toEqual(['floor/set-porch-outline'])
    const stored = storedPorch()!
    expect(sortedCornersOf(stored)).toEqual(
      sortedPoints(wrapAroundCorners({ southY: -2000 - STEP_MM })),
    )
    expectFlightsOnTheOutline(stored)
  })

  it('moves it 1000 mm with Shift', async () => {
    const { storedPorch } = mountWrapAround()

    await pressOnHandle('South edge', 'ArrowDown', true)

    expect(sortedCornersOf(storedPorch()!)).toEqual(
      sortedPoints(wrapAroundCorners({ southY: -2000 - SHIFT_STEP_MM })),
    )
  })

  it('moves the two edges that meet at a corner handle, each along its own normal', async () => {
    const { storedPorch } = mountWrapAround()

    await pressOnHandle('Southwest corner', 'ArrowLeft')

    expect(sortedCornersOf(storedPorch()!)).toEqual(
      sortedPoints(wrapAroundCorners({ westX: -2000 - STEP_MM })),
    )
  })

  it('is one undo step, and the undo keeps the porch selected', async () => {
    const { session, storedPorch, selection, porch } = mountWrapAround()
    const before = structuredClone(storedPorch()!)

    await pressOnHandle('South edge', 'ArrowDown')
    act(() => void session.undo())

    expect(storedPorch()).toEqual(before)
    expect(session.canUndo()).toBe(false)
    expect(selection.getSelectedElements().map((element) => element.id)).toEqual([porch.id])
  })

  it('leaves the focus on the proxy that moved the handle', async () => {
    mountWrapAround()

    await pressOnHandle('South edge', 'ArrowDown')

    expect(screen.getByRole('button', { name: 'South edge of Porch 1' })).toHaveFocus()
  })
})

describe('an arrow key on a handle of the wrap-around porch that the rules refuse', () => {
  it('changes nothing and adds no undo step', async () => {
    const { dispatched, session, storedPorch } = mountWrapAround()
    await pressOnHandle('West edge', 'ArrowRight', true)
    const afterTheFirst = structuredClone(storedPorch()!)
    expect(dispatched()).toHaveLength(1)

    await pressOnHandle('West edge', 'ArrowRight', true)

    expect(storedPorch()).toEqual(afterTheFirst)
    expect(dispatched()).toHaveLength(1)
    act(() => void session.undo())
    expect(session.canUndo()).toBe(false)
  })

  it('on the inside corner at the house, into the house, says a porch cannot stand there', async () => {
    const { dispatched, storedPorch } = mountWrapAround()
    const before = structuredClone(storedPorch()!)

    await pressOnHandle('Northeast inside corner', 'ArrowRight')

    expect(storedPorch()).toEqual(before)
    expect(dispatched()).toEqual([])
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
  })
})

describe('a pointer drag of an edge handle of the wrap-around porch', () => {
  // The end of the west arm stands 1000 mm short of the north face of the house (y = 6000), whose
  // west end is at x = 0. The pointer ends 50 mm short of that face and 50 mm west of its end, so it
  // lies within the reach of the snap, which is to the face and not to its line.
  const ARM_END_HANDLE = { x: -1000, y: 5000 }
  const NEAR_THE_FACE = { x: -50, y: 5950 }
  const ARM_END_ON_THE_FACE_MM = 6000

  it('snaps to the wall face and is one undo step, however many moves it takes', () => {
    const { pressDown, dragTo, release, storedPorch, session } = mountWrapAround(
      wrapAroundWithShortWestArm(),
    )
    const before = structuredClone(storedPorch()!)

    pressDown(ARM_END_HANDLE)
    dragTo({ x: -1000, y: 5500 })
    dragTo(NEAR_THE_FACE)
    release(NEAR_THE_FACE)

    const arm = storedPorch()!.outline.filter(({ start }) => start.x <= 0 && start.y > 0)
    for (const { start } of arm) expect(Math.round(start.y)).toBe(ARM_END_ON_THE_FACE_MM)
    expect(arm.length).toBeGreaterThan(0)
    act(() => void session.undo())
    expect(storedPorch()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})
