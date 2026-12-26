import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import type { ChimneyPose } from './chimney-pose'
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
 * Every figure has a first wall along the x axis from the origin and a second wall that leaves the
 * origin into positive y. The stack sits against the inner face of the first wall, in that corner.
 */
const ORIGIN: Point = { x: 0, y: 0 }
const LONG_WALL_MM = 4000
const BRANCH_MM = 2000
const FACE_OFFSET_MM = WALL_THICKNESS_MM / 2
const SIXTY = 60
/** Where the far side of a flush stack lies. */
const FAR_SIDE_Y_MM = FACE_OFFSET_MM + 2 * HALF_DEPTH_MM

const radiansOf = (degrees: number): number => (degrees * Math.PI) / 180

const wall = (id: string, start: Point, end: Point): Wall =>
  createWall(start, end, { id, thickness: WALL_THICKNESS_MM })

const firstWall = (): Wall => wall('wall-0', ORIGIN, { x: LONG_WALL_MM, y: 0 })

/** A point given by how far it lies along the second wall at 60 degrees, and out from that line. */
const bySecondWall = (alongMm: number, outMm = 0): Point =>
  rotatePoint({ x: alongMm, y: outMm }, ORIGIN, radiansOf(SIXTY))

/** The center of a stack whose far corner touches the inner face of the wall from `from` to `to`. */
function xTouching(from: Point, to: Point): number {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  const onFace = { x: from.x + along.y * FACE_OFFSET_MM, y: from.y - along.x * FACE_OFFSET_MM }
  const xAtFarSide = onFace.x + ((FAR_SIDE_Y_MM - onFace.y) * along.x) / along.y
  return xAtFarSide + HALF_DEPTH_MM
}

/** Within half a millimeter of `x` along the first wall, flush on its inner face. */
function expectFlushAt(pose: ChimneyPose | undefined, x: number): void {
  expect(pose).toBeDefined()
  expect(pose!.position.x).toBeCloseTo(x, 0)
  expect(pose!.position.y).toBeCloseTo(FACE_OFFSET_MM + HALF_DEPTH_MM, 0)
  expect(pose!.rotation).toBeCloseTo(0, 6)
}

function inEveryFaceOrder<T extends { walls: Wall[] }>(figures: readonly T[]) {
  return figures.flatMap((figure) =>
    faceOrders(wallFaceLines(floorOf(figure.walls))).map((faces) => ({ ...figure, ...faces })),
  )
}

describe('a chimney stack by a corner of a wall that is split there by a wall on its far side', () => {
  const SQUARE_X_MM = FACE_OFFSET_MM + HALF_DEPTH_MM
  const SHARP_X_MM = xTouching(ORIGIN, bySecondWall(LONG_WALL_MM))

  const splitAt = (degrees: number, jointMm: number): Wall[] => [
    firstWall(),
    wall('wall-1', ORIGIN, rotatePoint({ x: LONG_WALL_MM, y: 0 }, ORIGIN, radiansOf(degrees))),
    wall('wall-2', { x: jointMm, y: 0 }, { x: jointMm, y: -BRANCH_MM }),
  ]

  it.each(
    inEveryFaceOrder([
      { degrees: 90, jointMm: 200, pointerX: 230, x: SQUARE_X_MM, walls: splitAt(90, 200) },
      { degrees: 60, jointMm: 250, pointerX: 273, x: SHARP_X_MM, walls: splitAt(60, 250) },
      { degrees: 60, jointMm: 300, pointerX: 300, x: SHARP_X_MM, walls: splitAt(60, 300) },
    ]),
  )(
    'finds the corner of $degrees degrees past a split $jointMm mm out, faces $order',
    ({ pointerX, x, ordered }) => {
      const pose = chimneyPoseAgainstWall(
        { x: pointerX, y: 130 },
        { faces: ordered, toleranceMm: SNAP_RADIUS_MM },
      )

      expectFlushAt(pose, x)
    },
  )
})

describe('a chimney stack in a 60 degree corner of a second wall in two pieces out of line', () => {
  const JOINT_MM = 500
  const POINTER: Point = { x: 273, y: 130 }
  const farEnd = bySecondWall(LONG_WALL_MM)

  /** The second wall as two walls that meet at `joint`, the farther one running on to `end`. */
  const inTwoPieces = (second: string, joint: Point, end = farEnd) => ({
    second,
    x: xTouching(joint, end),
    walls: [firstWall(), wall('wall-1', ORIGIN, joint), wall('wall-2', joint, end)],
  })

  /** Negative is toward the first wall. */
  const sideOf = (signed: number): string => `${signed < 0 ? 'toward' : 'away from'} the first wall`

  const offTheLine = [-1, -0.1, 0.1, 1].map((outMm) =>
    inTwoPieces(
      `joined ${Math.abs(outMm)} mm off the line ${sideOf(outMm)}`,
      bySecondWall(JOINT_MM, outMm),
    ),
  )

  const bentBy = (degrees: number, jointMm = JOINT_MM) => {
    const joint = bySecondWall(jointMm)
    const run = rotatePoint({ x: BRANCH_MM, y: 0 }, ORIGIN, radiansOf(SIXTY + degrees))
    const end = { x: joint.x + run.x, y: joint.y + run.y }
    return inTwoPieces(`bent ${Math.abs(degrees)} degrees ${sideOf(degrees)}`, joint, end)
  }

  it.each(inEveryFaceOrder([...offTheLine, bentBy(-20), bentBy(20)]))(
    'moves out until it fits beside both pieces, $second, faces $order',
    ({ x, ordered }) => {
      const pose = chimneyPoseAgainstWall(POINTER, {
        faces: ordered,
        toleranceMm: SNAP_RADIUS_MM,
      })

      expectFlushAt(pose, x)
    },
  )

  /** A joint of the second wall that lies farther out than the far side of the stack. */
  const PAST_THE_STACK_MM = 1200

  const bentPastTheStack = [20, 50].map((degrees) => ({
    ...bentBy(degrees, PAST_THE_STACK_MM),
    x: xTouching(ORIGIN, farEnd),
  }))

  it.each(inEveryFaceOrder(bentPastTheStack))(
    'ignores a bend beyond the far side of the stack, $second, faces $order',
    ({ x, ordered }) => {
      const pose = chimneyPoseAgainstWall(POINTER, {
        faces: ordered,
        toleranceMm: SNAP_RADIUS_MM,
      })

      expectFlushAt(pose, x)
    },
  )
})
