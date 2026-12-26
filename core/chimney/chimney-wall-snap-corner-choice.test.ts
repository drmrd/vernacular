import { describe, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point } from '../model/types'
import { chimneyPoseAgainstWall } from './chimney-wall-snap'
import {
  expectPose,
  faceOrders,
  floorOf,
  HALF_DEPTH_MM,
  SNAP_RADIUS_MM,
  WALL_THICKNESS_MM,
} from './chimney-wall-test-support'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

const ORIGIN: Point = { x: 0, y: 0 }
const WALL_MM = 4000
const FACE_OFFSET_MM = WALL_THICKNESS_MM / 2

const radiansOf = (degrees: number): number => (degrees * Math.PI) / 180

const pointAt = (degrees: number, mm: number): Point =>
  rotatePoint({ x: mm, y: 0 }, ORIGIN, radiansOf(degrees))

describe('an end of a wall face that is not a corner for the stack', () => {
  const eastWall = createWall(ORIGIN, pointAt(0, WALL_MM), {
    id: 'wall-east',
    thickness: WALL_THICKNESS_MM,
  })

  it('leaves the stack at the pointer when no other face meets that end', () => {
    const faces = wallFaceLines(floorOf([eastWall]))

    const pose = chimneyPoseAgainstWall({ x: 100, y: 130 }, { faces, toleranceMm: SNAP_RADIUS_MM })

    expectPose(pose, { x: 100, y: FACE_OFFSET_MM + HALF_DEPTH_MM }, 0)
  })

  it('leaves the stack at the pointer when the corner there is beyond the snap radius', () => {
    const slantWall = createWall(ORIGIN, pointAt(60, WALL_MM), {
      id: 'wall-slant',
      thickness: WALL_THICKNESS_MM,
    })
    const faces = wallFaceLines(floorOf([eastWall, slantWall]))

    const pose = chimneyPoseAgainstWall({ x: 1000, y: 130 }, { faces, toleranceMm: SNAP_RADIUS_MM })

    expectPose(pose, { x: 1000, y: FACE_OFFSET_MM + HALF_DEPTH_MM }, 0)
  })
})

describe('a corner where two other faces meet the face of the stack', () => {
  /** A face that runs into the origin from `degrees`, with its open side toward the x axis. */
  const faceInto = (degrees: number): WallFaceLine => ({
    start: pointAt(degrees, WALL_MM),
    end: ORIGIN,
    positiveSide: false,
  })
  const faces = [
    { start: ORIGIN, end: pointAt(0, WALL_MM), positiveSide: true },
    faceInto(60),
    faceInto(75),
  ]
  const clearOfTheFaceAt60 = HALF_DEPTH_MM + (2 * HALF_DEPTH_MM) / Math.tan(radiansOf(60))

  it.each(faceOrders(faces))(
    'keeps the stack clear of the one that needs more room, faces $order',
    ({ ordered }) => {
      const pose = chimneyPoseAgainstWall(
        { x: 100, y: 30 },
        { faces: ordered, toleranceMm: SNAP_RADIUS_MM },
      )

      expectPose(pose, { x: clearOfTheFaceAt60, y: HALF_DEPTH_MM }, 0)
    },
  )
})
