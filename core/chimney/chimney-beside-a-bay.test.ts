import { describe, expect, it } from 'vitest'
import { southBay } from '../bay/bay-house-test-support'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import { chimneyTurnStops } from './chimney-turn'
import { chimneyPoseAgainstWall, type ChimneyWallSnapQuery } from './chimney-wall-snap'
import {
  closedRectangleWalls,
  expectPose,
  floorOf,
  HALF_DEPTH_MM,
  SNAP_RADIUS_MM,
} from './chimney-wall-test-support'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

const EIGHTH_TURN = Math.PI / 4
const EIGHTHS = Array.from({ length: 8 }, (_, index) => index * EIGHTH_TURN)
const QUARTERS = [0, 2 * EIGHTH_TURN, 4 * EIGHTH_TURN, 6 * EIGHTH_TURN]
const HALF_THICKNESS_MM = 100
const MIDDLE_OF_SOUTH_WALL_MM = 4000
const INSIDE_THE_BAY: Point = { x: MIDDLE_OF_SOUTH_WALL_MM, y: -300 }
const MIDDLE_OF_ROOM: Point = { x: MIDDLE_OF_SOUTH_WALL_MM, y: 3000 }

/** The canted bay, 2400 wide and 600 deep, in the middle of the south wall of the rectangle. */
const WITH_BAY = floorOf(closedRectangleWalls(), { bays: [southBay({ hostWallId: 'wall-0' })] })

function queryBesideTheBay(): ChimneyWallSnapQuery {
  return { faces: wallFaceLines(WITH_BAY), toleranceMm: SNAP_RADIUS_MM }
}

/** The faces that run along the line at `y`, as their west and east ends, west to east. */
function spansAlong(faces: readonly WallFaceLine[], y: number): [number, number][] {
  const onLine = (point: Point) => Math.abs(point.y - y) < LENGTH_TOLERANCE_MM
  return faces
    .filter(({ start, end }) => onLine(start) && onLine(end))
    .map(({ start, end }): [number, number] => [Math.min(start.x, end.x), Math.max(start.x, end.x)])
    .sort(([a], [b]) => a - b)
}

function expectStops(actual: readonly number[], expected: readonly number[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((stop, index) => expect(actual[index]).toBeCloseTo(stop, 9))
}

describe('the wall faces of a floor with a canted bay', () => {
  it('end the inner face of the south wall at each side of the open stretch', () => {
    const spans = spansAlong(wallFaceLines(WITH_BAY), HALF_THICKNESS_MM)

    expect(spans).toHaveLength(2)
    const [[westStart, westEnd], [eastStart, eastEnd]] = spans as [
      [number, number],
      [number, number],
    ]
    expect(westStart).toBeCloseTo(HALF_THICKNESS_MM, 0)
    expect(westEnd).toBeCloseTo(2841, 0)
    expect(eastStart).toBeCloseTo(5159, 0)
    expect(eastEnd).toBeCloseTo(7900, 0)
  })

  it('has no face of the south wall across the open stretch outside', () => {
    const spans = spansAlong(wallFaceLines(WITH_BAY), -HALF_THICKNESS_MM)

    expect(spans.filter(([west, east]) => west < 4000 && east > 4000)).toEqual([])
  })
})

describe('a chimney stack beside a canted bay', () => {
  it.each([150, -150])('takes no pose from the open stretch, pointer at y = %i', (y) => {
    const pointer = { x: MIDDLE_OF_SOUTH_WALL_MM, y }

    expect(chimneyPoseAgainstWall(pointer, queryBesideTheBay())).toBeUndefined()
  })

  it('stands flush on a slanted facet, turned with it', () => {
    // The west facet runs from (2800, 0) to (3400, -600), with the bay to its north east.
    const fromMiddleOfFacet = (mm: number): Point => ({
      x: 3100 + mm * Math.SQRT1_2,
      y: -300 + mm * Math.SQRT1_2,
    })

    const pose = chimneyPoseAgainstWall(
      fromMiddleOfFacet(HALF_THICKNESS_MM + 50),
      queryBesideTheBay(),
    )

    expectPose(pose, fromMiddleOfFacet(HALF_THICKNESS_MM + HALF_DEPTH_MM), 3 * EIGHTH_TURN)
  })
})

describe('chimneyTurnStops on a floor with a canted bay', () => {
  it.each([
    { where: 'inside the bay', point: INSIDE_THE_BAY },
    { where: 'in the room behind it', point: MIDDLE_OF_ROOM },
  ])('has the diagonals of the bay for a point $where', ({ point }) => {
    expectStops(chimneyTurnStops(WITH_BAY, point), EIGHTHS)
  })

  it('has the four quarter turns at the same point when the floor has no bay', () => {
    expectStops(chimneyTurnStops(floorOf(closedRectangleWalls()), INSIDE_THE_BAY), QUARTERS)
  })
})
