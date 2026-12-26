import { describe, expect, it } from 'vitest'

import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import {
  BEHIND_A_FACE_TOLERANCE_MM,
  depthBehind,
  LONG_WALL_MM,
  ORIGIN,
  pointFrom,
  radiansOf,
  type CornerFace,
} from './chimney-sharp-corner-test-support'
import { chimneyPoseAgainstWall } from './chimney-wall-snap'
import { expectPose, floorOf, HALF_DEPTH_MM, SNAP_RADIUS_MM } from './chimney-wall-test-support'
import { wallFaceLines } from './wall-face-lines'

const DEGREES = 35
const ANGLE = radiansOf(DEGREES)
const THICK_HALF_MM = 305
const THIN_HALF_MM = 57
/** Half the stack, and the run in which the other wall rises over the stack's full depth. */
const CLEAR_ALONG_FACE_MM = HALF_DEPTH_MM + (2 * HALF_DEPTH_MM) / Math.tan(ANGLE)

/** The inside faces of the thick wall along the x axis and the thin wall at 35 degrees from it. */
const THIN_ALONG = { x: Math.cos(ANGLE), y: Math.sin(ANGLE) }
const CORNER = {
  x: (THIN_HALF_MM + THICK_HALF_MM * THIN_ALONG.x) / THIN_ALONG.y,
  y: THICK_HALF_MM,
}
const THICK_FACE: CornerFace = { corner: CORNER, along: { x: 1, y: 0 }, out: { x: 0, y: 1 } }
const THIN_FACE: CornerFace = {
  corner: CORNER,
  along: THIN_ALONG,
  out: { x: THIN_ALONG.y, y: -THIN_ALONG.x },
}

const walls = [
  createWall(ORIGIN, { x: LONG_WALL_MM, y: 0 }, { id: 'thick', thickness: 2 * THICK_HALF_MM }),
  createWall(ORIGIN, rotatePoint({ x: LONG_WALL_MM, y: 0 }, ORIGIN, ANGLE), {
    id: 'thin',
    thickness: 2 * THIN_HALF_MM,
  }),
]

describe('a chimney stack in the sharp corner of a 610 mm wall and a 114 mm wall', () => {
  it.each([
    { snapped: 'thick', face: THICK_FACE, rotation: 0, alongMm: 100 },
    { snapped: 'thick', face: THICK_FACE, rotation: 0, alongMm: 700 },
    { snapped: 'thin', face: THIN_FACE, rotation: ANGLE, alongMm: 100 },
    { snapped: 'thin', face: THIN_FACE, rotation: ANGLE, alongMm: 700 },
  ])(
    'stands clear of both walls on the $snapped one, from $alongMm mm along it',
    ({ face, rotation, alongMm }) => {
      const pose = chimneyPoseAgainstWall(pointFrom(face, alongMm, 30), {
        faces: wallFaceLines(floorOf(walls)),
        toleranceMm: SNAP_RADIUS_MM,
      })

      expectPose(pose, pointFrom(face, CLEAR_ALONG_FACE_MM, HALF_DEPTH_MM), rotation)
      for (const wallFace of [THICK_FACE, THIN_FACE]) {
        expect(depthBehind(wallFace, pose!, 0)).toBeLessThanOrEqual(BEHIND_A_FACE_TOLERANCE_MM)
      }
    },
  )
})
