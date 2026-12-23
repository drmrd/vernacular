import { describe, expect, it } from 'vitest'
import {
  edgeIdsOf,
  endAt,
  expectFacing,
  expectLining,
  expectTroughFloor,
  geometryOf,
  gutteredGableRoof,
  gutteredLeanToRoof,
  type ExpectedEnd,
  type ExpectedLining,
  type ExpectedTroughFloor,
  type Facing,
  type Heights,
} from './roof-gutter-samples-test-support'

const GABLE_HEIGHTS: Heights = { floor: 2675, eaveLine: 2800, backTop: 2900 }
const LEAN_TO_HEIGHTS: Heights = { floor: 2750, eaveLine: 2850, backTop: 2925 }

const EAST_FACING: Facing = { x: 1, y: 0, z: 0 }
const WEST_FACING: Facing = { x: -1, y: 0, z: 0 }
const SOUTH_FACING: Facing = { x: 0, y: -1, z: 0 }

const GABLE_ENDS: ExpectedEnd[] = [
  { edgeId: 'south', eave: { x: -300, y: -400 }, back: { x: -300, y: -200 }, faces: EAST_FACING },
  { edgeId: 'south', eave: { x: 10300, y: -400 }, back: { x: 10300, y: -200 }, faces: WEST_FACING },
  { edgeId: 'north', eave: { x: -300, y: 8400 }, back: { x: -300, y: 8200 }, faces: EAST_FACING },
  { edgeId: 'north', eave: { x: 10300, y: 8400 }, back: { x: 10300, y: 8200 }, faces: WEST_FACING },
]

const LEAN_TO_ENDS: ExpectedEnd[] = [
  { edgeId: 'east', eave: { x: 4300, y: 3000 }, back: { x: 4150, y: 3000 }, faces: SOUTH_FACING },
  { edgeId: 'west', eave: { x: -300, y: 3000 }, back: { x: -150, y: 3000 }, faces: SOUTH_FACING },
]

describe('the box gutter of a gable roof', () => {
  const parts = () => geometryOf(gutteredGableRoof()).gutters

  it('runs troughs along the two eaves and none along the gables', () => {
    const { floors, sides } = parts()

    expect(edgeIdsOf(floors)).toEqual(['north', 'south'])
    expect(edgeIdsOf(sides)).toEqual(['north', 'north', 'south', 'south'])
    expectTroughFloor(floors, {
      edgeId: 'south',
      height: GABLE_HEIGHTS.floor,
      corners: [
        { x: -300, y: -400 },
        { x: 10300, y: -400 },
        { x: 10300, y: -200 },
        { x: -300, y: -200 },
      ],
    })
  })

  it('closes both ends of each trough on the rake lines, facing into the trough', () => {
    const { ends } = parts()

    expect(ends).toHaveLength(GABLE_ENDS.length)
    expect(ends.every((end) => end.roofId === 'gutter-gable')).toBe(true)
    expect(ends.every((end) => end.atRake)).toBe(true)
    for (const expected of GABLE_ENDS) {
      expectFacing(endAt(ends, expected, GABLE_HEIGHTS), expected.faces)
    }
  })
})

const LEAN_TO_FLOORS: ExpectedTroughFloor[] = [
  {
    edgeId: 'south',
    height: LEAN_TO_HEIGHTS.floor,
    corners: [
      { x: -300, y: -300 },
      { x: 4300, y: -300 },
      { x: 4150, y: -150 },
      { x: -150, y: -150 },
    ],
  },
  {
    edgeId: 'east',
    height: LEAN_TO_HEIGHTS.floor,
    corners: [
      { x: 4300, y: -300 },
      { x: 4300, y: 3000 },
      { x: 4150, y: 3000 },
      { x: 4150, y: -150 },
    ],
  },
  {
    edgeId: 'west',
    height: LEAN_TO_HEIGHTS.floor,
    corners: [
      { x: -300, y: -300 },
      { x: -150, y: -150 },
      { x: -150, y: 3000 },
      { x: -300, y: 3000 },
    ],
  },
]

const LEAN_TO_EAST_BACK: ExpectedLining = {
  edgeId: 'east',
  kind: 'back',
  from: { x: 4150, y: -150 },
  to: { x: 4150, y: 3000 },
  bottom: LEAN_TO_HEIGHTS.floor,
  top: LEAN_TO_HEIGHTS.backTop,
}

describe('the box gutter of a lean-to against a wall', () => {
  const parts = () => geometryOf(gutteredLeanToRoof()).gutters

  it('runs troughs along the three eaves and none along the wall', () => {
    const { floors, sides } = parts()

    expect(edgeIdsOf(floors)).toEqual(['east', 'south', 'west'])
    expect(edgeIdsOf(sides)).toEqual(['east', 'east', 'south', 'south', 'west', 'west'])
    for (const expected of LEAN_TO_FLOORS) expectTroughFloor(floors, expected)
    expectLining(sides, 'gutter-lean-to', LEAN_TO_EAST_BACK)
  })

  it('closes the two side troughs where they reach the wall, and leaves the hips open', () => {
    const { ends } = parts()

    expect(edgeIdsOf(ends)).toEqual(['east', 'west'])
    expect(ends.some((end) => end.atRake)).toBe(false)
    for (const expected of LEAN_TO_ENDS) {
      expectFacing(endAt(ends, expected, LEAN_TO_HEIGHTS), expected.faces)
    }
  })
})
