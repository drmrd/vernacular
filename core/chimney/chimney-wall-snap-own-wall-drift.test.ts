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
 * The stack's own wall runs east from the origin in two pieces. Their joint lies a little off the
 * straight line, and the stack sits against the inner face of the farther piece.
 */
const ORIGIN: Point = { x: 0, y: 0 }
const FAR_END: Point = { x: 4000, y: 0 }
const CENTER_OFF_WALL_LINE_MM = WALL_THICKNESS_MM / 2 + HALF_DEPTH_MM
/** Negative lies south of the line, outside the room. */
const DRIFTS_MM = [-1, -0.1, 0.1, 1]

const wall = (id: string, start: Point, end: Point): Wall =>
  createWall(start, end, { id, thickness: WALL_THICKNESS_MM })

function ownWall(joint: Point): Wall[] {
  return [wall('own-near', ORIGIN, joint), wall('own-far', joint, FAR_END)]
}

/** Parallel to the piece from `joint` to the far end, with one side on its inner face. */
function expectFlushOnFartherPiece(pose: ChimneyPose, joint: Point): void {
  const run = { x: FAR_END.x - joint.x, y: FAR_END.y - joint.y }
  const fromJoint = { x: pose.position.x - joint.x, y: pose.position.y - joint.y }
  const offLine = (run.x * fromJoint.y - run.y * fromJoint.x) / Math.hypot(run.x, run.y)

  expect(offLine).toBeCloseTo(CENTER_OFF_WALL_LINE_MM, 1)
  expect(Math.sin(pose.rotation - Math.atan2(run.y, run.x))).toBeCloseTo(0, 6)
}

function inEveryFaceOrder<T extends { walls: Wall[] }>(figures: readonly T[]) {
  return figures.flatMap((figure) =>
    faceOrders(wallFaceLines(floorOf(figure.walls))).map((faces) => ({ ...figure, ...faces })),
  )
}

describe('a chimney stack in a 60 degree corner of its own wall drawn slightly crooked', () => {
  /** Where the center lies when the own wall is straight. */
  const STRAIGHT_X_MM = 830.4
  const secondWall = wall('second', ORIGIN, rotatePoint(FAR_END, ORIGIN, (60 * Math.PI) / 180))

  it.each(
    inEveryFaceOrder(
      DRIFTS_MM.map((drift) => {
        const joint = { x: 250, y: drift }
        return { drift, joint, walls: [...ownWall(joint), secondWall] }
      }),
    ),
  )(
    'fits into the corner as beside a straight wall, joint $drift mm off, faces $order',
    ({ joint, ordered }) => {
      const pose = chimneyPoseAgainstWall(
        { x: 300, y: 130 },
        { faces: ordered, toleranceMm: SNAP_RADIUS_MM },
      )

      expect(pose).toBeDefined()
      expect(Math.abs(pose!.position.x - STRAIGHT_X_MM)).toBeLessThan(1)
      expectFlushOnFartherPiece(pose!, joint)
    },
  )
})

describe('a chimney stack by a joint of a slightly crooked wall, far from any corner', () => {
  const POINTER: Point = { x: 1100, y: 130 }

  it.each(
    inEveryFaceOrder(
      DRIFTS_MM.map((drift) => {
        const joint = { x: 1000, y: drift }
        return { drift, joint, walls: ownWall(joint) }
      }),
    ),
  )('stays at the pointer, joint $drift mm off, faces $order', ({ joint, ordered }) => {
    const pose = chimneyPoseAgainstWall(POINTER, {
      faces: ordered,
      toleranceMm: SNAP_RADIUS_MM,
    })

    expect(pose).toBeDefined()
    expect(pose!.position.x).toBeCloseTo(POINTER.x, 0)
    expectFlushOnFartherPiece(pose!, joint)
  })
})

const radians = (degrees: number): number => (degrees * Math.PI) / 180

describe('a chimney stack by a joint where its own wall bends by more than a degree', () => {
  const BEND: Point = { x: 1000, y: 20 }

  it.each(inEveryFaceOrder([{ walls: ownWall(BEND) }]))(
    'treats the joint as a corner and moves past it, faces $order',
    ({ ordered }) => {
      const pose = chimneyPoseAgainstWall(
        { x: 1100, y: 150 },
        { faces: ordered, toleranceMm: SNAP_RADIUS_MM },
      )

      expect(pose).toBeDefined()
      expect(pose!.position.x).toBeCloseTo(1306.4, 0)
      expect(pose!.position.y).toBeCloseTo(423, 0)
      expectFlushOnFartherPiece(pose!, BEND)
    },
  )
})

describe('a chimney stack by a wall that curves in steps of less than a degree', () => {
  const FIRST_JOINT: Point = { x: 1000, y: 0 }
  const LAST_JOINT = rotatePoint({ x: 1100, y: 0 }, FIRST_JOINT, radians(0.8))
  const CURVED_END = rotatePoint(
    { x: LAST_JOINT.x + 3000, y: LAST_JOINT.y },
    LAST_JOINT,
    radians(1.6),
  )
  const walls = [
    wall('own-first', ORIGIN, FIRST_JOINT),
    wall('own-step', FIRST_JOINT, LAST_JOINT),
    wall('own-last', LAST_JOINT, CURVED_END),
  ]

  it.each(inEveryFaceOrder([{ walls }]))(
    'finds the corner where the wall leaves the line of its first piece, faces $order',
    ({ ordered }) => {
      const pose = chimneyPoseAgainstWall(
        { x: LAST_JOINT.x + 20, y: LAST_JOINT.y + 130 },
        { faces: ordered, toleranceMm: SNAP_RADIUS_MM },
      )

      expect(pose).toBeDefined()
      expect(pose!.position.x).toBeCloseTo(1295.7, 0)
      expect(pose!.position.y).toBeCloseTo(412, 0)
      expect(pose!.rotation).toBeCloseTo(radians(1.6), 6)
    },
  )
})
