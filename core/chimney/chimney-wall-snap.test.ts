import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import type { Point } from '../model/types'
import { closedRectangleWalls } from './chimney-wall-test-support'
import { chimneyPoseAgainstWall, type ChimneyWallSnapQuery } from './chimney-wall-snap'
import { wallFaceLines } from './wall-face-lines'

const SNAP_RADIUS_MM = 150
const HALF_DEPTH_MM = 305
const FACE_OFFSET_MM = 100
const TURN_RADIANS = Math.PI / 6
const PRECISION = 6

const ORIGIN: Point = { x: 0, y: 0 }

function queryOver(turnRadians = 0, toleranceMm = SNAP_RADIUS_MM): ChimneyWallSnapQuery {
  return { faces: wallFaceLines(closedRectangleWalls(turnRadians)), toleranceMm }
}

function expectPose(
  pose: ReturnType<typeof chimneyPoseAgainstWall>,
  position: Point,
  rotation: number,
): void {
  expect(pose).toBeDefined()
  expect(pose!.position.x).toBeCloseTo(position.x, PRECISION)
  expect(pose!.position.y).toBeCloseTo(position.y, PRECISION)
  expect(pose!.rotation).toBeCloseTo(rotation, PRECISION)
}

describe('chimneyPoseAgainstWall', () => {
  it('sets the stack flush on the inner face of the south wall, inside the room', () => {
    const pose = chimneyPoseAgainstWall({ x: 4000, y: 150 }, queryOver())

    expectPose(pose, { x: 4000, y: 405 }, 0)
  })

  it('sets the stack flush on the outer face of the south wall, outside the house', () => {
    const pose = chimneyPoseAgainstWall({ x: 4000, y: -150 }, queryOver())

    expectPose(pose, { x: 4000, y: -405 }, 0)
  })

  it('puts a pointer inside the wall body on the open side of the nearer face', () => {
    expectPose(chimneyPoseAgainstWall({ x: 4000, y: 50 }, queryOver()), { x: 4000, y: 405 }, 0)
    expectPose(chimneyPoseAgainstWall({ x: 4000, y: -50 }, queryOver()), { x: 4000, y: -405 }, 0)
  })

  it('gives a pointer exactly on the center line to the face on the positive side of the wall', () => {
    const pose = chimneyPoseAgainstWall({ x: 4000, y: 0 }, queryOver())

    expectPose(pose, { x: 4000, y: 405 }, 0)
  })

  it('turns the stack a quarter turn on a face that runs along the y axis', () => {
    const pose = chimneyPoseAgainstWall({ x: 150, y: 3000 }, queryOver())

    expectPose(pose, { x: 405, y: 3000 }, Math.PI / 2)
  })

  it('reduces the rotation to at least zero and less than a half turn for every face', () => {
    const query = queryOver()

    for (const { start, end } of query.faces) {
      const length = Math.hypot(end.x - start.x, end.y - start.y)
      const openSide = { x: -(end.y - start.y) / length, y: (end.x - start.x) / length }
      const midpoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
      const pointer = {
        x: midpoint.x + openSide.x * (FACE_OFFSET_MM / 2),
        y: midpoint.y + openSide.y * (FACE_OFFSET_MM / 2),
      }

      const pose = chimneyPoseAgainstWall(pointer, query)

      expect(pose).toBeDefined()
      expect(pose!.rotation).toBeGreaterThanOrEqual(0)
      expect(pose!.rotation).toBeLessThan(Math.PI)
    }
  })

  it('gives no pose for a pointer farther than the tolerance from every face', () => {
    expect(chimneyPoseAgainstWall({ x: 4000, y: 400 }, queryOver())).toBeUndefined()
  })

  it('gives no pose for a pointer when there are no faces', () => {
    expect(
      chimneyPoseAgainstWall({ x: 4000, y: 150 }, { faces: [], toleranceMm: 150 }),
    ).toBeUndefined()
  })

  it('takes the angle of a wall that is turned and sits flush against its face', () => {
    const query = queryOver(TURN_RADIANS)
    const faceMiddle = rotatePoint({ x: 4000, y: FACE_OFFSET_MM }, ORIGIN, TURN_RADIANS)
    const inward = { x: -Math.sin(TURN_RADIANS), y: Math.cos(TURN_RADIANS) }
    const pointer = {
      x: faceMiddle.x + inward.x * (FACE_OFFSET_MM / 2),
      y: faceMiddle.y + inward.y * (FACE_OFFSET_MM / 2),
    }

    const pose = chimneyPoseAgainstWall(pointer, query)

    expectPose(
      pose,
      {
        x: faceMiddle.x + inward.x * HALF_DEPTH_MM,
        y: faceMiddle.y + inward.y * HALF_DEPTH_MM,
      },
      TURN_RADIANS,
    )
  })

  it('gives no pose at a tolerance of zero for a pointer off every face', () => {
    const query = queryOver(0, 0)

    for (const pointer of [
      { x: 4000, y: 150 },
      { x: 4000, y: -150 },
      { x: 4000, y: 50 },
      { x: 150, y: 3000 },
    ]) {
      expect(chimneyPoseAgainstWall(pointer, query)).toBeUndefined()
    }
  })
})
