import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { liveRegionText, nudgeCandidateBy, press } from '../roof/roof-tool-plan-test-support'
import {
  armPorchTool,
  EAST_OUT,
  mountPorchTool,
  setFirstCornerOnTheFace,
  setPorchCornersFromTheFace,
  WEST_ON_FACE,
} from './porch-tool-test-support'

const CORNER_SET = 'Porch corner set'
const CORNER_SET_ON_FACE = 'Porch corner set on a wall face'
const PORCH_PLACED = 'Porch placed'
const NO_FIT = 'No porch fits that rectangle'

// On the outer face of the north wall, so a porch drawn from it stands apart from the first one.
const NORTH_WEST_ON_FACE: Point = { x: 1000, y: 6100 }
const NORTH_EAST_OUT: Point = { x: 7000, y: 8600 }

/** The element that carries the live region's sentence; a repeated sentence replaces it. */
function carrier(): Element | null {
  return document.querySelector('.plan-overlay__live > *')
}

// Far from every wall face, so a corner set here stays where it is set.
const OPEN_FIRST: Point = { x: 2000, y: -4000 }
// Level with the first corner, so a rectangle between the two has no depth.
const OPEN_LEVEL_WITH_FIRST: Point = { x: 5000, y: -4000 }

async function mountArmed() {
  const mounted = mountPorchTool()
  await armPorchTool()
  return mounted
}

describe('a first corner set with the Porch tool by a press', () => {
  it('is announced', async () => {
    const { pressAt } = await mountArmed()

    pressAt(OPEN_FIRST)

    expect(liveRegionText()).toBe(CORNER_SET)
  })

  it('is announced with the wall face named when the corner snapped to one', async () => {
    const { pressAt } = await mountArmed()

    pressAt(WEST_ON_FACE)

    expect(liveRegionText()).toBe(CORNER_SET_ON_FACE)
  })
})

describe('a first corner set with the Porch tool by Enter', () => {
  it('is announced', async () => {
    await mountArmed()
    await nudgeCandidateBy(OPEN_FIRST.x, OPEN_FIRST.y)

    await press('Enter')

    expect(liveRegionText()).toBe(CORNER_SET)
  })

  it('is announced with the wall face named when the candidate snapped to one', async () => {
    await mountArmed()

    await setFirstCornerOnTheFace()

    expect(liveRegionText()).toBe(CORNER_SET_ON_FACE)
  })
})

describe('a porch placed with the Porch tool', () => {
  it('is announced after the second press, though the new porch is selected', async () => {
    const { pressAt, porches, selection } = await mountArmed()

    pressAt(WEST_ON_FACE)
    pressAt(EAST_OUT)

    expect(porches()).toHaveLength(1)
    expect(selection.getSelectedIds().size).toBe(1)
    expect(liveRegionText()).toBe(PORCH_PLACED)
  })

  it('is announced after the second Enter, though the new porch is selected', async () => {
    const { porches, selection } = await mountArmed()

    await setPorchCornersFromTheFace()

    expect(porches()).toHaveLength(1)
    expect(selection.getSelectedIds().size).toBe(1)
    expect(liveRegionText()).toBe(PORCH_PLACED)
  })

  it('stops being announced at the next pointer move, which returns to the selection text', async () => {
    const { pressAt, moveTo } = await mountArmed()
    pressAt(WEST_ON_FACE)
    pressAt(EAST_OUT)
    expect(liveRegionText()).toBe(PORCH_PLACED)

    moveTo(OPEN_FIRST)

    expect(liveRegionText()).toMatch(/^Selected Porch 1/)
  })
})

describe('a second porch placed in a row with the Porch tool', () => {
  it('is announced again, in a new live region element', async () => {
    const { pressAt, porches } = await mountArmed()
    pressAt(WEST_ON_FACE)
    pressAt(EAST_OUT)
    expect(liveRegionText()).toBe(PORCH_PLACED)
    const first = carrier()

    pressAt(NORTH_WEST_ON_FACE)
    pressAt(NORTH_EAST_OUT)

    expect(porches()).toHaveLength(2)
    expect(liveRegionText()).toBe(PORCH_PLACED)
    expect(carrier()).not.toBe(first)
  })
})

describe('a rectangle the Porch tool refuses', () => {
  it('is not announced as a placed porch, by two presses', async () => {
    const { pressAt } = await mountArmed()

    pressAt(OPEN_FIRST)
    pressAt(OPEN_LEVEL_WITH_FIRST)

    expect(liveRegionText()).toBe(NO_FIT)
  })

  it('is not announced as a placed porch, by two Enters on one level', async () => {
    const { porches } = await mountArmed()
    await nudgeCandidateBy(OPEN_FIRST.x, OPEN_FIRST.y)

    await press('Enter')
    await nudgeCandidateBy(OPEN_LEVEL_WITH_FIRST.x - OPEN_FIRST.x, 0)
    await press('Enter')

    expect(porches()).toEqual([])
    expect(liveRegionText()).toBe(NO_FIT)
  })

  it('replaces the announcement of the porch placed before it', async () => {
    const { pressAt, porches } = await mountArmed()
    pressAt(WEST_ON_FACE)
    pressAt(EAST_OUT)
    expect(liveRegionText()).toBe(PORCH_PLACED)

    pressAt(OPEN_FIRST)
    pressAt(OPEN_LEVEL_WITH_FIRST)

    expect(porches()).toHaveLength(1)
    expect(liveRegionText()).toBe(NO_FIT)
  })
})
