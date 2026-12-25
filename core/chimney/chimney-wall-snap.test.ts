import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import { at, partitionEndingAt } from '../topology/partition-end-test-support'
import {
  closedRectangleWalls,
  expectPose,
  HALF_DEPTH_MM,
  SNAP_RADIUS_MM,
  floorOf,
} from './chimney-wall-test-support'
import { chimneyPoseAgainstWall, type ChimneyWallSnapQuery } from './chimney-wall-snap'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

const FACE_OFFSET_MM = 100
const POINTER_INSET_MM = 50
const TURN_RADIANS = Math.PI / 6

const ORIGIN: Point = { x: 0, y: 0 }

function queryOver(turnRadians = 0, toleranceMm = SNAP_RADIUS_MM): ChimneyWallSnapQuery {
  return { faces: wallFaceLines(floorOf(closedRectangleWalls(turnRadians))), toleranceMm }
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
        x: midpoint.x + openSide.x * POINTER_INSET_MM,
        y: midpoint.y + openSide.y * POINTER_INSET_MM,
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
      x: faceMiddle.x + inward.x * POINTER_INSET_MM,
      y: faceMiddle.y + inward.y * POINTER_INSET_MM,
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

  it.each([30, 45, 60, 120, 200, 300])(
    'gives a pointer on the center line to the inner face when the story is turned %i degrees',
    (degrees) => {
      const turn = (degrees * Math.PI) / 180
      const query = queryOver(turn)

      for (const localX of [1000, 2500, 4000, 6500]) {
        const pointer = rotatePoint({ x: localX, y: 0 }, ORIGIN, turn)

        const pose = chimneyPoseAgainstWall(pointer, query)

        expectPose(
          pose,
          rotatePoint({ x: localX, y: FACE_OFFSET_MM + HALF_DEPTH_MM }, ORIGIN, turn),
          turn % Math.PI,
        )
      }
    },
  )

  it('gives rotation zero, not a half turn, for a rectangle turned a half turn', () => {
    const pointer = rotatePoint({ x: 4000, y: FACE_OFFSET_MM + POINTER_INSET_MM }, ORIGIN, Math.PI)

    const pose = chimneyPoseAgainstWall(pointer, queryOver(Math.PI))

    expect(pose!.rotation).toBe(0)
  })

  it('gives a rotation of positive zero for a face that ends at negative zero', () => {
    const face: WallFaceLine = {
      start: { x: 1000, y: 0 },
      end: { x: 0, y: -0 },
      positiveSide: true,
    }

    const pose = chimneyPoseAgainstWall(
      { x: 500, y: -POINTER_INSET_MM },
      { faces: [face], toleranceMm: SNAP_RADIUS_MM },
    )

    expect(Object.is(pose!.rotation, 0)).toBe(true)
  })

  it('snaps a pointer exactly the tolerance from a face and not one just beyond it', () => {
    const face: WallFaceLine = { start: { x: 0, y: 0 }, end: { x: 1000, y: 0 }, positiveSide: true }
    const query = { faces: [face], toleranceMm: SNAP_RADIUS_MM }

    expect(chimneyPoseAgainstWall({ x: 500, y: SNAP_RADIUS_MM }, query)).toBeDefined()
    expect(chimneyPoseAgainstWall({ x: 500, y: SNAP_RADIUS_MM + 1 }, query)).toBeUndefined()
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

describe('chimneyPoseAgainstWall ties', () => {
  it('gives a center-line pointer the positive face whatever order the faces come in', () => {
    const faces = [...wallFaceLines(floorOf(closedRectangleWalls()))].reverse()

    const pose = chimneyPoseAgainstWall({ x: 4000, y: 0 }, { faces, toleranceMm: SNAP_RADIUS_MM })

    expectPose(pose, { x: 4000, y: 405 }, 0)
  })

  it('gives the nearer face when two faces differ in distance by exactly the length tolerance', () => {
    const positive: WallFaceLine = {
      start: { x: 0, y: 0 },
      end: { x: 1, y: 0 },
      positiveSide: true,
    }
    const nearer: WallFaceLine = {
      start: { x: 1, y: LENGTH_TOLERANCE_MM },
      end: { x: 0, y: LENGTH_TOLERANCE_MM },
      positiveSide: false,
    }
    const pointer = { x: 0.5, y: LENGTH_TOLERANCE_MM }

    for (const faces of [
      [positive, nearer],
      [nearer, positive],
    ]) {
      const pose = chimneyPoseAgainstWall(pointer, { faces, toleranceMm: SNAP_RADIUS_MM })

      expectPose(pose, { x: 0.5, y: LENGTH_TOLERANCE_MM - HALF_DEPTH_MM }, 0)
    }
  })

  it('gives the positive face when two faces differ in distance by less than the length tolerance', () => {
    const positive: WallFaceLine = {
      start: { x: 0, y: 0 },
      end: { x: 1, y: 0 },
      positiveSide: true,
    }
    const nearer: WallFaceLine = {
      start: { x: 1, y: LENGTH_TOLERANCE_MM / 2 },
      end: { x: 0, y: LENGTH_TOLERANCE_MM / 2 },
      positiveSide: false,
    }
    const pointer = { x: 0.5, y: LENGTH_TOLERANCE_MM / 2 }

    for (const faces of [
      [positive, nearer],
      [nearer, positive],
    ]) {
      const pose = chimneyPoseAgainstWall(pointer, { faces, toleranceMm: SNAP_RADIUS_MM })

      expectPose(pose, { x: 0.5, y: HALF_DEPTH_MM }, 0)
    }
  })
})

describe('chimneyPoseAgainstWall where a partition ends inside a wall', () => {
  it.each([0, 20, 100])(
    'sets the stack flush on the far face when the partition ends %s mm past the center line',
    (end) => {
      const faces = wallFaceLines(floorOf(partitionEndingAt(at(0, end))))

      const pose = chimneyPoseAgainstWall(at(0, 20), { faces, toleranceMm: SNAP_RADIUS_MM })

      expectPose(pose, at(0, 150 + HALF_DEPTH_MM), 0)
    },
  )
})
