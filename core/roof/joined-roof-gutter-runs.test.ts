// Like troughs of two or more roofs run on with no end along one eave line, through a butt joint,
// and where walls are a little out of line.
import { describe, expect, it } from 'vitest'
import type { Point, Project } from '../model/types'
import {
  ALIGNED_WING,
  alignedWingRoof,
  bothOrders,
  buttJoint,
  EASTWARD,
  eaveRowRoof,
  expectExactlyEnds,
  JOINT_VARIANTS,
  LEFT,
  LEG_B,
  RIGHT,
  rowEnds,
  SOUTHWARD,
  threeInARow,
  turned,
  turnedEnd,
  WESTWARD,
} from './joined-roof-gutter-runs-test-support'
import {
  gutteredOnEveryEave,
  isCoveredBy,
  joinedGeometryOf,
  MAIN,
} from './joined-roof-gutters-test-support'
import {
  legBRoof,
  legBRoofWithWestWallOutOfLine,
  mainRoof,
} from './joined-roof-samples-test-support'
import type { ExpectedEnd } from './roof-gutter-samples-test-support'

/** Whether a floor of each of the two roofs covers the point. */
function coverOf(project: Pick<Project, 'floors'>, roofIds: [string, string], point: Point) {
  return roofIds.map((roofId) => isCoveredBy(joinedGeometryOf(project, roofId), point))
}

const WING_RAKE_ENDS: ExpectedEnd[] = [
  {
    edgeId: 'west',
    eave: { x: -400, y: 10300 },
    back: { x: -200, y: 10300 },
    faces: SOUTHWARD,
  },
  { edgeId: 'east', eave: { x: 4400, y: 10300 }, back: { x: 4200, y: 10300 }, faces: SOUTHWARD },
]

describe('like box gutters of two roofs along one eave line', () => {
  const [mainFirst, wingFirst] = bothOrders(
    gutteredOnEveryEave(mainRoof()),
    gutteredOnEveryEave(alignedWingRoof()),
  )

  it.each([
    { name: 'main roof', project: mainFirst!, mainAt: 6250, wingAt: 6350 },
    { name: 'wing', project: wingFirst!, mainAt: 1900, wingAt: 2100 },
  ])(
    'run on with ends at the wing rake only, the $name stored first',
    ({ project, mainAt, wingAt }) => {
      const ids: [string, string] = [MAIN, ALIGNED_WING]

      expectExactlyEnds(joinedGeometryOf(project, MAIN), [])
      expectExactlyEnds(joinedGeometryOf(project, ALIGNED_WING), WING_RAKE_ENDS)
      expect(coverOf(project, ids, { x: -300, y: mainAt })).toEqual([true, false])
      expect(coverOf(project, ids, { x: -300, y: wingAt })).toEqual([false, true])
    },
  )
})

describe.each(JOINT_VARIANTS)(
  'like box gutters through a $joint butt joint, turned $degrees degrees',
  ({ joint, degrees }) => {
    const { left, right } = buttJoint(joint)
    const projects = bothOrders(
      turned(gutteredOnEveryEave(left), degrees),
      turned(gutteredOnEveryEave(right), degrees),
    )
    const turnedEnds = (ends: ExpectedEnd[]) => ends.map((end) => turnedEnd(end, degrees))

    it.each(projects)('stop at the outer walls only, in order %#', (project) => {
      expectExactlyEnds(joinedGeometryOf(project, LEFT), turnedEnds(rowEnds(0, EASTWARD)))
      expectExactlyEnds(joinedGeometryOf(project, RIGHT), turnedEnds(rowEnds(10000, WESTWARD)))
    })
  },
)

describe('like box gutters where a rake overhang passes over an abutting edge', () => {
  const projects = bothOrders(
    gutteredOnEveryEave(
      eaveRowRoof(LEFT, { fromX: 0, toX: 5000, westKind: 'gable', eastKind: 'gable' }),
    ),
    gutteredOnEveryEave(
      eaveRowRoof(RIGHT, { fromX: 5000, toX: 10000, westKind: 'abutting', eastKind: 'gable' }),
    ),
  )

  it.each(projects)('stop at the outer rakes only, in order %#', (project) => {
    expectExactlyEnds(joinedGeometryOf(project, LEFT), rowEnds(-300, EASTWARD))
    expectExactlyEnds(joinedGeometryOf(project, RIGHT), rowEnds(10300, WESTWARD))
    expect(coverOf(project, [LEFT, RIGHT], { x: 5150, y: -300 })).toEqual([false, true])
  })
})

describe('like box gutters of three roofs on one line', () => {
  it('stop at the two outer walls only', () => {
    const project = threeInARow('guttered')

    expectExactlyEnds(joinedGeometryOf(project, 'roof-row-a'), rowEnds(0, EASTWARD))
    expectExactlyEnds(joinedGeometryOf(project, 'roof-row-b'), [])
    expectExactlyEnds(joinedGeometryOf(project, 'roof-row-c'), rowEnds(10000, WESTWARD))
  })
})

describe('like box gutters all around an L-shaped house', () => {
  it.each([
    { walls: 'in line', leg: legBRoof() },
    { walls: '10 mm out of line', leg: legBRoofWithWestWallOutOfLine(10) },
  ])('have no end with the west walls $walls, in either order', ({ leg }) => {
    const projects = bothOrders(gutteredOnEveryEave(mainRoof()), gutteredOnEveryEave(leg))

    for (const project of projects) {
      for (const roofId of [MAIN, LEG_B]) {
        const geometry = joinedGeometryOf(project, roofId)
        expect(geometry.gutters.floors).not.toEqual([])
        expectExactlyEnds(geometry, [])
      }
    }
  })
})
