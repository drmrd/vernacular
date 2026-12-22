import { describe, expect, it } from 'vitest'
import type { RoofEaveEndCorners, RoofGutterEnd, RoofPoint } from '../index'
import {
  edgeIdsOf,
  expectLining,
  expectTroughFloor,
  geometryOf,
  gutteredGableRoof,
  gutteredLeanToRoof,
  type ExpectedLining,
  type ExpectedTroughFloor,
} from './roof-gutter-samples-test-support'
import { isSamePointSet } from './roof-samples-test-support'

interface Facing {
  x: number
  y: number
  z: number
}

/** A trough end: where its eave stops, and the plan direction from there back into the trough. */
interface ExpectedEnd {
  edgeId: string
  /** The plan point of the end on the eave line, and the one on the back line. */
  eave: { x: number; y: number }
  back: { x: number; y: number }
  faces: Facing
}

interface Heights {
  floor: number
  eaveLine: number
  backTop: number
}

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

function cornersOf({ eave, back }: ExpectedEnd, heights: Heights): RoofPoint[] {
  return [
    { ...eave, height: heights.floor },
    { ...back, height: heights.floor },
    { ...back, height: heights.backTop },
    { ...eave, height: heights.eaveLine },
  ]
}

/** The unit normal of a polygon whose corners run counterclockwise, by Newell's method. */
function unitNormalOf(corners: RoofEaveEndCorners): Facing {
  let sum: Facing = { x: 0, y: 0, z: 0 }
  corners.forEach((current, index) => {
    const next = corners[(index + 1) % corners.length] ?? current
    sum = {
      x: sum.x + (current.y - next.y) * (current.height + next.height),
      y: sum.y + (current.height - next.height) * (current.x + next.x),
      z: sum.z + (current.x - next.x) * (current.y + next.y),
    }
  })
  const length = Math.hypot(sum.x, sum.y, sum.z)
  return { x: sum.x / length, y: sum.y / length, z: sum.z / length }
}

function endAt(ends: readonly RoofGutterEnd[], expected: ExpectedEnd, heights: Heights) {
  const matches = ends.filter(
    (end) =>
      end.edgeId === expected.edgeId && isSamePointSet(end.corners, cornersOf(expected, heights)),
  )
  expect(matches, `one end at ${JSON.stringify(cornersOf(expected, heights))}`).toHaveLength(1)
  return matches[0]!
}

function expectFacing(end: RoofGutterEnd, facing: Facing): void {
  const normal = unitNormalOf(end.corners)
  expect(normal.x).toBeCloseTo(facing.x)
  expect(normal.y).toBeCloseTo(facing.y)
  expect(normal.z).toBeCloseTo(facing.z)
}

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
    for (const expected of LEAN_TO_ENDS) {
      expectFacing(endAt(ends, expected, LEAN_TO_HEIGHTS), expected.faces)
    }
  })
})
