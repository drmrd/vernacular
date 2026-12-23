// A box gutter of a joined roof is closed wherever no like trough continues it: beside a roof
// with no gutter or one of another size, at a step, and at a wall of another body.
import { describe, expect, it } from 'vitest'
import type { RoofPoint } from '../index'
import {
  ALIGNED_WING,
  alignedWingRoof,
  bothOrders,
  buttJoint,
  EASTWARD,
  eaveRowRoof,
  endMovedNorth,
  expectExactlyEnds,
  expectWestRun,
  JOINT_VARIANTS,
  LEFT,
  LEG_B,
  LOW_WING,
  lowWingRoof,
  movedNorth,
  RIGHT,
  ROW_MAIN,
  rowEnds,
  SMALL_GUTTER,
  SMALL_HEIGHTS,
  SOUTHWARD,
  threeInARow,
  turned,
  turnedEnd,
  WESTWARD,
} from './joined-roof-gutter-runs-test-support'
import {
  gutteredOnEveryEave,
  joinedGeometryOf,
  MAIN,
  TROUGH_HEIGHTS,
} from './joined-roof-gutters-test-support'
import {
  legBRoofWithWestWallOutOfLine,
  mainRoof,
  oneStory,
  VERTEX_TOLERANCE_MM,
} from './joined-roof-samples-test-support'
import type { RoofGeometry } from './roof-geometry'
import {
  endAt,
  expectFacing,
  NO_PARTS,
  type ExpectedEnd,
  type Facing,
} from './roof-gutter-samples-test-support'
import { isSamePointSet } from './roof-samples-test-support'

const HALF_TURN = Math.SQRT1_2
const SOUTH_WESTWARD: Facing = { x: -HALF_TURN, y: -HALF_TURN, z: 0 }
const SOUTH_EASTWARD: Facing = { x: HALF_TURN, y: -HALF_TURN, z: 0 }
const NORTH_EASTWARD: Facing = { x: HALF_TURN, y: HALF_TURN, z: 0 }
const NORTH_WESTWARD: Facing = { x: -HALF_TURN, y: HALF_TURN, z: 0 }

/** The end of the main west trough on its north-west hip. */
const MAIN_HIP_END: ExpectedEnd = {
  edgeId: 'west',
  eave: { x: -400, y: 6400 },
  back: { x: -200, y: 6200 },
  faces: SOUTH_WESTWARD,
}
/** The end of the main north trough on the valley at the east side of the wing. */
const MAIN_VALLEY_END: ExpectedEnd = {
  edgeId: 'north',
  eave: { x: 4400, y: 6400 },
  back: { x: 4200, y: 6200 },
  faces: SOUTH_EASTWARD,
}
/** Where the main west trough stops at the gable wall of a wing stored first. */
const MAIN_WALL_END: ExpectedEnd = {
  edgeId: 'west',
  eave: { x: -400, y: 2000 },
  back: { x: -200, y: 2000 },
  faces: SOUTHWARD,
}
const SMALL_WING_ENDS: ExpectedEnd[] = [
  { edgeId: 'west', eave: { x: -400, y: 10300 }, back: { x: -250, y: 10300 }, faces: SOUTHWARD },
  { edgeId: 'west', eave: { x: -400, y: 6400 }, back: { x: -250, y: 6250 }, faces: NORTH_EASTWARD },
  { edgeId: 'east', eave: { x: 4400, y: 10300 }, back: { x: 4250, y: 10300 }, faces: SOUTHWARD },
  { edgeId: 'east', eave: { x: 4400, y: 6400 }, back: { x: 4250, y: 6250 }, faces: NORTH_WESTWARD },
]

describe('a box gutter on the main roof beside a wing with none on its eave line', () => {
  const [mainFirst, wingFirst] = bothOrders(gutteredOnEveryEave(mainRoof()), alignedWingRoof())

  it('stops on the hip and on the valley with the main roof stored first', () => {
    expectExactlyEnds(joinedGeometryOf(mainFirst!, MAIN), [MAIN_HIP_END, MAIN_VALLEY_END])
    expect(joinedGeometryOf(mainFirst!, ALIGNED_WING).gutters).toEqual(NO_PARTS)
  })

  it('stops at the gable wall of the wing and on the valley with the wing stored first', () => {
    expectExactlyEnds(joinedGeometryOf(wingFirst!, MAIN), [MAIN_WALL_END, MAIN_VALLEY_END])
    expect(joinedGeometryOf(wingFirst!, ALIGNED_WING).gutters).toEqual(NO_PARTS)
  })

  it('lines the front and back of the west trough as far as its floor reaches', () => {
    const main = joinedGeometryOf(wingFirst!, MAIN)

    expectWestRun(main, 'front', {
      from: { x: -400, y: -400 },
      to: { x: -400, y: 2000 },
      top: TROUGH_HEIGHTS.eaveLine,
    })
    expectWestRun(main, 'back', {
      from: { x: -200, y: 2000 },
      to: { x: -200, y: -200 },
      top: TROUGH_HEIGHTS.backTop,
    })
  })
})

describe('box gutters of two sizes along one eave line', () => {
  it('closes each trough on the hip line and on the valley', () => {
    const project = oneStory([
      gutteredOnEveryEave(mainRoof()),
      gutteredOnEveryEave(alignedWingRoof(), SMALL_GUTTER),
    ])

    expectExactlyEnds(joinedGeometryOf(project, MAIN), [MAIN_HIP_END, MAIN_VALLEY_END])
    expectExactlyEnds(joinedGeometryOf(project, ALIGNED_WING), SMALL_WING_ENDS, SMALL_HEIGHTS)
  })
})

describe.each(JOINT_VARIANTS)(
  'box gutters that stop at a $joint butt joint, turned $degrees degrees',
  ({ joint, degrees }) => {
    const { left, right } = buttJoint(joint)
    const turnedEnds = (ends: ExpectedEnd[]) => ends.map((end) => turnedEnd(end, degrees))
    const leftEnds = turnedEnds([...rowEnds(0, EASTWARD), ...rowEnds(5000, WESTWARD)])

    it.each(bothOrders(turned(gutteredOnEveryEave(left), degrees), turned(right, degrees)))(
      'close the trough beside a roof with none, in order %#',
      (project) => {
        expectExactlyEnds(joinedGeometryOf(project, LEFT), leftEnds)
        expect(joinedGeometryOf(project, RIGHT).gutters).toEqual(NO_PARTS)
      },
    )

    it('close troughs of two sizes back to back', () => {
      const project = oneStory([
        turned(gutteredOnEveryEave(left), degrees),
        turned(gutteredOnEveryEave(right, SMALL_GUTTER), degrees),
      ])
      const smallEnds = turnedEnds([
        ...rowEnds(10000, WESTWARD, SMALL_GUTTER.width),
        ...rowEnds(5000, EASTWARD, SMALL_GUTTER.width),
      ])

      expectExactlyEnds(joinedGeometryOf(project, LEFT), leftEnds)
      expectExactlyEnds(joinedGeometryOf(project, RIGHT), smallEnds, SMALL_HEIGHTS)
    })
  },
)

describe('box gutters on both sides of a roof with none on one line', () => {
  it('closes each trough at the walls of the bare roof between them', () => {
    const project = threeInARow('bare')

    expectExactlyEnds(joinedGeometryOf(project, 'roof-row-a'), [
      ...rowEnds(0, EASTWARD),
      ...rowEnds(4000, WESTWARD),
    ])
    expect(joinedGeometryOf(project, 'roof-row-b').gutters).toEqual(NO_PARTS)
    expectExactlyEnds(joinedGeometryOf(project, 'roof-row-c'), [
      ...rowEnds(10000, WESTWARD),
      ...rowEnds(7000, EASTWARD),
    ])
  })
})

interface ShortEnd {
  edgeId: string
  faces: Facing
  /** Each corner as x, y, height. */
  corners: [number, number, number][]
}

function expectShortEnd({ gutters }: RoofGeometry, { edgeId, faces, corners }: ShortEnd): void {
  const expected: RoofPoint[] = corners.map(([x, y, height]) => ({ x, y, height }))
  const matches = gutters.ends.filter(
    (end) => end.edgeId === edgeId && isSamePointSet(end.corners, expected),
  )
  expect(matches, `one end at ${JSON.stringify(expected)}`).toHaveLength(1)
  expectFacing(matches[0]!, faces)
}

const LEFT_STEP_ENDS: ShortEnd[] = [
  {
    edgeId: 'south',
    faces: WESTWARD,
    corners: [
      [5000, -400, 2375],
      [5000, -395, 2375],
      [5000, -395, 2502.5],
      [5000, -400, 2500],
    ],
  },
  {
    edgeId: 'north',
    faces: WESTWARD,
    corners: [
      [5000, 6200, 2375],
      [5000, 6205, 2375],
      [5000, 6205, 2597.5],
      [5000, 6200, 2600],
    ],
  },
]
const RIGHT_STEP_ENDS: ShortEnd[] = [
  {
    edgeId: 'south',
    faces: EASTWARD,
    corners: [
      [5000, -200, 2375],
      [5000, -195, 2375],
      [5000, -195, 2600],
      [5000, -200, 2597.5],
    ],
  },
  {
    edgeId: 'north',
    faces: EASTWARD,
    corners: [
      [5000, 6400, 2375],
      [5000, 6405, 2375],
      [5000, 6405, 2500],
      [5000, 6400, 2502.5],
    ],
  },
]

/** The outer ends of the trough, then one short end over each step at the joint. */
function expectSteppedEnds(geometry: RoofGeometry, outer: ExpectedEnd[], steps: ShortEnd[]): void {
  const { ends } = geometry.gutters
  expect(ends, JSON.stringify(ends)).toHaveLength(outer.length + steps.length)
  for (const end of outer) expectFacing(endAt(ends, end, TROUGH_HEIGHTS), end.faces)
  for (const step of steps) expectShortEnd(geometry, step)
}

describe('like box gutters with a step between them at a butt joint', () => {
  const { left, right } = buttJoint('gable')
  const stepped = (distance: number) =>
    bothOrders(gutteredOnEveryEave(left), movedNorth(gutteredOnEveryEave(right), distance))
  const rightOuter = (distance: number) =>
    rowEnds(10000, WESTWARD).map((end) => endMovedNorth(end, distance))

  it.each(stepped(5))('get a short end over each 5 mm step, in order %#', (project) => {
    expectSteppedEnds(joinedGeometryOf(project, LEFT), rowEnds(0, EASTWARD), LEFT_STEP_ENDS)
    expectSteppedEnds(joinedGeometryOf(project, RIGHT), rightOuter(5), RIGHT_STEP_ENDS)
  })

  it.each(stepped(0.5))('stay open over a step under 1 mm, in order %#', (project) => {
    expectExactlyEnds(joinedGeometryOf(project, LEFT), rowEnds(0, EASTWARD))
    expectExactlyEnds(joinedGeometryOf(project, RIGHT), rightOuter(0.5))
  })
})

/** Whether the point lies within the corner tolerance of the expected place and height. */
function isNear(point: RoofPoint, expected: RoofPoint): boolean {
  return (['x', 'y', 'height'] as const).every(
    (axis) => Math.abs(point[axis] - expected[axis]) <= VERTEX_TOLERANCE_MM,
  )
}

/** Where the main west trough stops as the west wall of the other leg crosses its own. */
const CROSSING_END_CORNERS: RoofPoint[] = [
  { x: -400, y: 5001.6, height: 2375 },
  { x: -200, y: 5000.8, height: 2375 },
  { x: -200, y: 5000.8, height: 2600 },
  { x: -400, y: 5001.6, height: 2500 },
]

describe('a box gutter beside a leg with none whose wall is 40 mm out of line', () => {
  it.each(bothOrders(gutteredOnEveryEave(mainRoof()), legBRoofWithWestWallOutOfLine(40)))(
    'closes the west trough where the walls cross, in order %#',
    (project) => {
      const { ends } = joinedGeometryOf(project, MAIN).gutters

      const west = ends.filter((end) => end.edgeId === 'west')

      expect(west, JSON.stringify(ends)).toHaveLength(1)
      const { corners } = west[0]!
      for (const expected of CROSSING_END_CORNERS) {
        expect(
          corners.some((point) => isNear(point, expected)),
          JSON.stringify(corners),
        ).toBe(true)
      }
      expectFacing(west[0]!, { x: 0.004, y: 1, z: 0 })
      expect(joinedGeometryOf(project, LEG_B).gutters).toEqual(NO_PARTS)
    },
  )
})

const WALL_ENDS: ExpectedEnd[] = [
  { edgeId: 'south', eave: { x: 0, y: 1100 }, back: { x: 0, y: 1300 }, faces: WESTWARD },
  { edgeId: 'south', eave: { x: -4300, y: 1100 }, back: { x: -4300, y: 1300 }, faces: EASTWARD },
  { edgeId: 'north', eave: { x: 0, y: 4900 }, back: { x: 0, y: 4700 }, faces: WESTWARD },
  { edgeId: 'north', eave: { x: -4300, y: 4900 }, back: { x: -4300, y: 4700 }, faces: EASTWARD },
]

describe('a box gutter of a low wing that runs into a gable wall of another body', () => {
  const rowMain = eaveRowRoof(ROW_MAIN, {
    fromX: 0,
    toX: 10000,
    westKind: 'gable',
    eastKind: 'gable',
  })

  it.each(bothOrders(rowMain, gutteredOnEveryEave(lowWingRoof())))(
    'closes each trough at the wall as at its own rake, in order %#',
    (project) => {
      expectExactlyEnds(joinedGeometryOf(project, LOW_WING), WALL_ENDS)
      expect(joinedGeometryOf(project, ROW_MAIN).gutters).toEqual(NO_PARTS)
    },
  )

  it.each(bothOrders(rowMain, gutteredOnEveryEave(lowWingRoof())))(
    'marks the ends at its own rake and not those at the wall, in order %#',
    (project) => {
      const { ends } = joinedGeometryOf(project, LOW_WING).gutters

      const isAtWall = ({ corners }: (typeof ends)[number]) => Math.abs(corners[0].x) < 1
      expect(ends.map((end) => end.atRake)).toEqual(ends.map((end) => !isAtWall(end)))
    },
  )
})
