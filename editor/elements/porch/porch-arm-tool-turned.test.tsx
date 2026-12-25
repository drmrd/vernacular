import { act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createWall, type Point, type Wall } from '../../../core'
import { turnedAboutOrigin } from '../../../core/porch/porch-inside-corner-samples-test-support'
import { liveRegionText, nudgeCandidateBy, press } from '../roof/roof-tool-plan-test-support'
import { turned, turnedRectangleWalls, WALL_THICKNESS_MM } from '../roof/roof-tool-test-support'
import {
  addArmButton,
  ARM_ADDED,
  ARM_FIRST,
  ARM_SECOND,
  clickAddArm,
  JOINED_CORNERS,
} from './porch-arm-tool-test-support'
import { activeToolName, frontPorch, mountSelectedPorch } from './porch-steps-test-support'

// The invented house and its front porch, turned counterclockwise about the plan origin. The points
// below are given as they stand before the turn.
const TURN_DEGREES = 15

const inPlan = (point: Point): Point => turned(point, TURN_DEGREES)

const CORNER_SET = 'Arm corner set'
const CORNER_SET_ON_PORCH = 'Arm corner set on an edge of the porch'

/** The middle of the far side of the porch. */
const FAR_EDGE_MIDDLE: Point = { x: 4000, y: -2500 }
/** A point of the deck more than a meter from every side of the porch and every wall face. */
const MIDDLE_OF_THE_DECK: Point = { x: 4000, y: -1300 }
/** The far corner of an entry bay that starts on the far side of the porch. */
const BAY_OUT: Point = { x: 6000, y: -5000 }
const BAY_CORNERS: readonly Point[] = [
  { x: 1000, y: -2500 },
  { x: 4000, y: -2500 },
  { x: 4000, y: -5000 },
  { x: 6000, y: -5000 },
  { x: 6000, y: -2500 },
  { x: 7000, y: -2500 },
  { x: 7000, y: -100 },
  { x: 1000, y: -100 },
]

/** Arrows from the middle of the far side to the second corner, along the plan axes. */
const KEYED_REACH: Point = { x: 3000, y: -3000 }
// Those arrows seen in the directions of the porch: 3000 (cos 15 - sin 15) wide and
// 3000 (cos 15 + sin 15) deep.
const KEYED_EAST_MM = 4000 + 2121.32
const KEYED_SOUTH_MM = -2500 - 3674.23
const KEYED_CORNERS: readonly Point[] = [
  { x: 1000, y: -2500 },
  { x: 4000, y: -2500 },
  { x: 4000, y: KEYED_SOUTH_MM },
  { x: KEYED_EAST_MM, y: KEYED_SOUTH_MM },
  { x: KEYED_EAST_MM, y: -2500 },
  { x: 7000, y: -2500 },
  { x: 7000, y: -100 },
  { x: 1000, y: -100 },
]

function mountTurned(walls: Wall[] = turnedRectangleWalls(TURN_DEGREES)) {
  return mountSelectedPorch(turnedAboutOrigin(frontPorch(), TURN_DEGREES), { walls })
}

async function mountTurnedAndArmed(walls?: Wall[]) {
  const mounted = mountTurned(walls)
  await clickAddArm()
  return mounted
}

/** Asserts `actual` is the corners of `expected`, turned with the house, each within 1 mm. */
function expectTurnedCorners(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const corner of expected.map(inPlan)) {
    const gaps = actual.map(({ x, y }) => Math.hypot(x - corner.x, y - corner.y))
    expect(Math.min(...gaps), `corner at ${corner.x}, ${corner.y}`).toBeLessThanOrEqual(1)
  }
}

type Mounted = ReturnType<typeof mountTurned>

function storedCorners({ storedPorch }: Mounted): Point[] {
  return storedPorch()!.outline.map((edge) => edge.start)
}

describe('an arm drawn with the pointer on a porch that stands at an angle', () => {
  it("runs in the porch's directions between the two presses", async () => {
    const mounted = await mountTurnedAndArmed()
    mounted.turnSnappingOff()

    mounted.pressAt(inPlan(ARM_FIRST))
    mounted.pressAt(inPlan(ARM_SECOND))

    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/set-porch-outline'])
    expectTurnedCorners(storedCorners(mounted), JOINED_CORNERS)
  })

  it('shows the porch with the arm while the second corner moves', async () => {
    const { pressAt, moveTo, outlineCorners } = await mountTurnedAndArmed()

    pressAt(inPlan(ARM_FIRST))
    moveTo(inPlan(ARM_SECOND))

    expectTurnedCorners(outlineCorners() ?? [], JOINED_CORNERS)
  })
})

describe('an arm set from the keyboard on a porch that stands at an angle', () => {
  it("adds a bay that runs in the porch's directions", async () => {
    const mounted = mountTurned()
    act(() => addArmButton().focus())
    await userEvent.keyboard('{Enter}')

    await press('Enter')
    await nudgeCandidateBy(KEYED_REACH.x, KEYED_REACH.y)
    await press('Enter')

    expect(liveRegionText()).toBe(ARM_ADDED)
    expect(activeToolName()).toBe('Select')
    expectTurnedCorners(storedCorners(mounted), KEYED_CORNERS)
  })
})

describe('the first corner of an arm on a porch that stands at an angle', () => {
  it('snaps to a side of the porch within the snap radius, and says so', async () => {
    const mounted = await mountTurnedAndArmed()
    const nearTheSide = { x: FAR_EDGE_MIDDLE.x, y: FAR_EDGE_MIDDLE.y - mounted.snapRadiusMm() / 2 }

    mounted.pressAt(inPlan(nearTheSide))
    expect(liveRegionText()).toBe(CORNER_SET_ON_PORCH)
    mounted.pressAt(inPlan(BAY_OUT))

    expectTurnedCorners(storedCorners(mounted), BAY_CORNERS)
  })

  it('says it is on a side of the porch when pressed there with snapping off', async () => {
    const { pressAt, turnSnappingOff } = await mountTurnedAndArmed()
    turnSnappingOff()

    pressAt(inPlan(FAR_EDGE_MIDDLE))

    expect(liveRegionText()).toBe(CORNER_SET_ON_PORCH)
  })

  it('names no side when pressed in the middle of the deck', async () => {
    const { pressAt } = await mountTurnedAndArmed()

    pressAt(inPlan(MIDDLE_OF_THE_DECK))

    expect(liveRegionText()).toBe(CORNER_SET)
  })
})

// The same house with its south-east corner cut off by a wall at 45 degrees to the porch.
const CHAMFERED_HOUSE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 8000, y: 2000 },
  { x: 8000, y: 6000 },
  { x: 0, y: 6000 },
]
// On the outer face of the slanted wall, which runs along y = x - 6000 - 100 * sqrt(2).
const ON_THE_SLANTED_FACE: Point = { x: 6600, y: 600 - 100 * Math.SQRT2 }
const CHAMFER_ARM_OUT: Point = { x: 9000, y: -2500 }
const CHAMFER_JOINED_CORNERS: readonly Point[] = [
  { x: 1000, y: -2500 },
  { x: CHAMFER_ARM_OUT.x, y: -2500 },
  { x: CHAMFER_ARM_OUT.x, y: ON_THE_SLANTED_FACE.y },
  { x: ON_THE_SLANTED_FACE.x, y: ON_THE_SLANTED_FACE.y },
  { x: ON_THE_SLANTED_FACE.x, y: -100 },
  { x: 1000, y: -100 },
]

function chamferedHouseWalls(): Wall[] {
  const corners = CHAMFERED_HOUSE.map(inPlan)
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

describe('an arm started on a wall face that does not run with the porch', () => {
  it("still runs in the porch's directions", async () => {
    const mounted = await mountTurnedAndArmed(chamferedHouseWalls())

    mounted.pressAt(inPlan(ON_THE_SLANTED_FACE))
    mounted.pressAt(inPlan(CHAMFER_ARM_OUT))

    expectTurnedCorners(storedCorners(mounted), CHAMFER_JOINED_CORNERS)
  })
})
