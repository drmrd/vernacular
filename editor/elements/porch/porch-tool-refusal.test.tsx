import { describe, expect, it } from 'vitest'
import type { Point, Porch } from '../../../core'
import { axisRectangle, inMillimeters } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, planNotice } from '../roof/roof-tool-test-support'
import {
  armPorchTool,
  FRONT_FACE_MM,
  mountPorchTool,
  porchCorners,
} from './porch-tool-test-support'

const NO_FIT = 'No porch fits that rectangle'
const INSIDE_THE_HOUSE = 'A porch cannot stand inside the house'
const NO_FLOOR = 'Choose a floor to draw a porch'

const OPEN_FIRST: Point = { x: 2000, y: -4000 }
const OPEN_SECOND: Point = { x: 5000, y: -6000 }
// Level with the first corner, so the rectangle has no depth.
const OPEN_LEVEL_WITH_FIRST: Point = { x: 5000, y: -4000 }
const OPEN_NEAR_FIRST: Point = { x: 2100, y: -4100 }
const WEST_ON_FACE: Point = { x: 1000, y: FRONT_FACE_MM }
// Two meters into the story from the front wall, so the rectangle covers part of the room.
const INTO_THE_ROOM: Point = { x: 7000, y: 2000 }

async function mountArmed(options?: Parameters<typeof mountPorchTool>[0]) {
  const mounted = mountPorchTool(options)
  await armPorchTool()
  return mounted
}

interface Pressable {
  readonly pressAt: (point: Point) => void
  readonly porches: () => readonly Porch[]
}

// The next two presses make a porch between exactly those two points, so no earlier press left a
// corner behind.
function expectNextTwoPressesToDrawThePorch({ pressAt, porches }: Pressable): void {
  pressAt(OPEN_FIRST)
  pressAt(OPEN_SECOND)
  expect(porches().map(porchCorners)).toEqual([axisRectangle(OPEN_FIRST, OPEN_SECOND)])
}

describe('two presses with the Porch tool that leave no rectangle to build on', () => {
  it('with no depth between them add nothing and say no porch fits that rectangle', async () => {
    const { pressAt, porches, dispatched } = await mountArmed()

    pressAt(OPEN_FIRST)
    pressAt(OPEN_LEVEL_WITH_FIRST)

    expect(planNotice()).toBe(NO_FIT)
    expect(porches()).toEqual([])
    expect(dispatched()).toEqual([])
  })

  it('keep the first corner, so the next press draws a porch from it', async () => {
    const { pressAt, porches } = await mountArmed()
    pressAt(OPEN_FIRST)
    pressAt(OPEN_LEVEL_WITH_FIRST)
    expect(planNotice()).toBe(NO_FIT)

    pressAt(OPEN_SECOND)

    expect(porches().map(porchCorners)).toEqual([axisRectangle(OPEN_FIRST, OPEN_SECOND)])
    expect(planNotice()).toBeNull()
  })

  it('keep the notice through pointer moves while the outline follows, until the next press', async () => {
    const { pressAt, moveTo, porches, outlineCorners } = await mountArmed()
    pressAt(OPEN_FIRST)
    pressAt(OPEN_LEVEL_WITH_FIRST)
    expect(planNotice()).toBe(NO_FIT)

    moveTo(OPEN_NEAR_FIRST)

    expect(planNotice()).toBe(NO_FIT)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(
      axisRectangle(OPEN_FIRST, OPEN_NEAR_FIRST),
    )
    pressAt(OPEN_SECOND)
    expect(porches().map(porchCorners)).toEqual([axisRectangle(OPEN_FIRST, OPEN_SECOND)])
    expect(planNotice()).toBeNull()
  })
})

describe('two presses with the Porch tool that reach into the house', () => {
  it('add nothing and say a porch cannot stand inside the house', async () => {
    const { pressAt, porches, dispatched, session } = await mountArmed()

    pressAt(WEST_ON_FACE)
    pressAt(INTO_THE_ROOM)

    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(porches()).toEqual([])
    expect(dispatched()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })
})

describe('a press with the Porch tool and no active floor', () => {
  it('adds nothing and says to choose a floor, until a floor is chosen', async () => {
    const mounted = await mountArmed({ activeFloorId: null })

    mounted.pressAt(OPEN_FIRST)

    expect(planNotice()).toBe(NO_FLOOR)
    expect(mounted.porches()).toEqual([])
    mounted.changeActiveFloor(GROUND_FLOOR_ID)
    expect(planNotice()).toBeNull()
    expectNextTwoPressesToDrawThePorch(mounted)
  })
})
