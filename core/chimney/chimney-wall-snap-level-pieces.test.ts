import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { chimneyPoseAgainstWall } from './chimney-wall-snap'
import {
  faceOrders,
  floorOf,
  HALF_DEPTH_MM,
  SNAP_RADIUS_MM,
  WALL_THICKNESS_MM,
} from './chimney-wall-test-support'
import { wallFaceLines } from './wall-face-lines'

/**
 * Every figure has a first wall along the x axis from the origin and other walls that leave the
 * origin into positive y. The stack sits against the inner face of the first wall, in that corner.
 */
const ORIGIN: Point = { x: 0, y: 0 }
const FACE_OFFSET_MM = WALL_THICKNESS_MM / 2

/** A wall from each point to the next. */
function wallsThrough(prefix: string, points: readonly Point[]): Wall[] {
  return points.slice(1).map((end, index) =>
    createWall(points[index]!, end, {
      id: `${prefix}-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

/** A closet whose side wall leaves the corner at a slant and runs on as the front wall. */
function closet(shoulder: Point, frontEndY = shoulder.y): Wall[] {
  return wallsThrough('closet', [
    ORIGIN,
    { x: 3000, y: 0 },
    { x: 3000, y: frontEndY },
    shoulder,
    ORIGIN,
  ])
}

function inEveryFaceOrder<T extends { walls: Wall[] }>(figures: readonly T[]) {
  return figures.flatMap((figure) =>
    faceOrders(wallFaceLines(floorOf(figure.walls))).map((faces) => ({ ...figure, ...faces })),
  )
}

/** Within half a millimeter of `x` along the first wall, flush on its inner face. */
function expectFlushAt(pointer: Point, faces: ReturnType<typeof wallFaceLines>, x: number): void {
  const pose = chimneyPoseAgainstWall(pointer, { faces, toleranceMm: SNAP_RADIUS_MM })

  expect(pose).toBeDefined()
  expect(pose!.position.x).toBeCloseTo(x, 0)
  expect(pose!.position.y).toBeCloseTo(FACE_OFFSET_MM + HALF_DEPTH_MM, 0)
  expect(pose!.rotation).toBeCloseTo(0, 6)
}

describe('a chimney stack in the corner of a closet too shallow for it', () => {
  const AT_45_DEGREES: Point = { x: 700, y: 700 }
  const AT_50_DEGREES: Point = { x: 587, y: 700 }
  const PAST_THE_SLANT_AT_45_MM = 1046.4

  it.each(
    inEveryFaceOrder([
      {
        front: 'parallel to the stack, past a slant of 45 degrees',
        x: PAST_THE_SLANT_AT_45_MM,
        walls: closet(AT_45_DEGREES),
      },
      {
        front: 'parallel to the stack, past a slant of 50 degrees',
        x: 938.6,
        walls: closet(AT_50_DEGREES),
      },
      {
        front: 'rising 3 mm toward its far end',
        x: PAST_THE_SLANT_AT_45_MM,
        walls: closet(AT_45_DEGREES, AT_45_DEGREES.y + 3),
      },
      {
        front: 'falling 3 mm toward its far end',
        x: PAST_THE_SLANT_AT_45_MM,
        walls: closet(AT_45_DEGREES, AT_45_DEGREES.y - 3),
      },
    ]),
  )(
    'moves past the slanted side only, with the front wall $front, faces $order',
    ({ x, ordered }) => {
      expectFlushAt({ x: 330, y: 130 }, ordered, x)
    },
  )
})

/** Faces given directly, since walls that meet this sharply are not joined into one corner. */
describe('a chimney stack in a corner whose other face leaves at a very small angle', () => {
  const FACE_MM = 2000
  const radians = (8 * Math.PI) / 180
  const faces = [
    { start: ORIGIN, end: { x: 4000, y: 0 }, positiveSide: true },
    {
      start: { x: FACE_MM * Math.cos(radians), y: FACE_MM * Math.sin(radians) },
      end: ORIGIN,
      positiveSide: false,
    },
  ]

  it.each(faceOrders(faces))('moves past the end of that face, faces $order', ({ ordered }) => {
    const pose = chimneyPoseAgainstWall(
      { x: 100, y: 1 },
      { faces: ordered, toleranceMm: SNAP_RADIUS_MM },
    )

    expect(pose).toBeDefined()
    expect(pose!.position.x).toBeCloseTo(FACE_MM * Math.cos(radians) + HALF_DEPTH_MM, 0)
    expect(pose!.position.y).toBeCloseTo(HALF_DEPTH_MM, 0)
  })
})

describe('a chimney stack beside a second wall that comes back after it passes the stack', () => {
  const PAST_THE_FIRST_PIECE_MM = 1305.7

  /** The second wall climbs past the far side of the stack, comes down to `y`, and runs level. */
  const comingBackTo = (y: number) => ({
    y,
    walls: [
      ...wallsThrough('first', [ORIGIN, { x: 4000, y: 0 }]),
      ...wallsThrough('second', [ORIGIN, { x: 1000, y: 840 }, { x: 2500, y }, { x: 4000, y }]),
    ],
  })

  it.each(inEveryFaceOrder([comingBackTo(600), comingBackTo(540)]))(
    'does not follow the wall beyond that point, level at $y mm, faces $order',
    ({ ordered }) => {
      expectFlushAt({ x: 360, y: 130 }, ordered, PAST_THE_FIRST_PIECE_MM)
    },
  )
})

describe('a chimney stack beside a second wall that flattens out below its far side', () => {
  const BEND = rotatePoint({ x: 500, y: 0 }, ORIGIN, Math.PI / 3)

  /** The second wall leaves the corner at 60 degrees and goes on rising less after the bend. */
  const goingOnAt = (degrees: number, verdict: string, x: number) => {
    const end = rotatePoint({ x: BEND.x + 2500, y: BEND.y }, BEND, (degrees * Math.PI) / 180)
    return {
      degrees,
      verdict,
      x,
      walls: [
        ...wallsThrough('first', [ORIGIN, { x: 4000, y: 0 }]),
        ...wallsThrough('second', [ORIGIN, BEND, end]),
      ],
    }
  }

  it.each(
    inEveryFaceOrder([goingOnAt(8, 'does not follow', 617.2), goingOnAt(15, 'follows', 1975.1)]),
  )('$verdict a piece that rises $degrees degrees, faces $order', ({ x, ordered }) => {
    expectFlushAt({ x: 273, y: 130 }, ordered, x)
  })
})
