import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { Point } from '../model/types'
import {
  BEHIND_A_FACE_TOLERANCE_MM,
  depthBehind,
  expectStack,
  FACE_OFFSET_MM,
  facesAt,
  LONG_WALL_MM,
  ORIGIN,
  pointFrom,
  poseFor,
  radiansOf,
} from './chimney-sharp-corner-test-support'
import { chimneyPoseAgainstWall } from './chimney-wall-snap'
import {
  faceOrders,
  floorOf,
  HALF_DEPTH_MM,
  SNAP_RADIUS_MM,
  WALL_THICKNESS_MM,
} from './chimney-wall-test-support'
import { wallFaceLines } from './wall-face-lines'

const SIXTY = 60
/** The nearest a stack's center comes to a 60 degree corner, along a face, and stays clear. */
const CLEAR_ALONG_FACE_MM = 657.2
const POINTER_OUT_MM = 30
/** Past the corner's reach, and still so near that a stack centered there meets the other wall. */
const BESIDE_THE_CORNER_MM = [SNAP_RADIUS_MM + 1, 300, 500, 650]

describe('a chimney stack beside a corner of 60 degrees, past the reach of the corner', () => {
  it.each(
    BESIDE_THE_CORNER_MM.flatMap((alongMm) => [
      { alongMm, nearer: 'first', face: 0, rotation: 0, turnDegrees: 0 },
      { alongMm, nearer: 'second', face: 1, rotation: SIXTY, turnDegrees: 0 },
      { alongMm, nearer: 'first', face: 0, rotation: 0, turnDegrees: 37 },
    ]),
  )(
    'moves along the $nearer face until it is clear, from $alongMm mm, turned by $turnDegrees degrees',
    ({ alongMm, face, rotation, turnDegrees }) => {
      const figure = { degrees: SIXTY, turnDegrees }
      const faces = facesAt(SIXTY, 1)
      const snapped = faces[face]!

      const pose = poseFor(pointFrom(snapped, alongMm, POINTER_OUT_MM), figure)

      const position = pointFrom(snapped, CLEAR_ALONG_FACE_MM, HALF_DEPTH_MM)
      expectStack(pose, figure, { position, degrees: rotation })
      for (const wallFace of faces) {
        expect(depthBehind(wallFace, pose, turnDegrees)).toBeLessThanOrEqual(
          BEHIND_A_FACE_TOLERANCE_MM,
        )
      }
    },
  )

  it.each([700, 900])('stays at the pointer %i mm along a face, where it is clear', (alongMm) => {
    const face = facesAt(SIXTY, 1)[0]

    const pose = poseFor(pointFrom(face, alongMm, POINTER_OUT_MM), { degrees: SIXTY })

    const position = pointFrom(face, alongMm, HALF_DEPTH_MM)
    expectStack(pose, { degrees: SIXTY }, { position, degrees: 0 })
  })

  it('stays at the pointer on the outer side of the walls', () => {
    const face = facesAt(SIXTY, -1)[0]

    const pose = poseFor(pointFrom(face, 300, POINTER_OUT_MM), { degrees: SIXTY })

    const position = pointFrom(face, 300, HALF_DEPTH_MM)
    expectStack(pose, { degrees: SIXTY }, { position, degrees: 0 })
  })
})

describe('a chimney stack beside a corner, past the reach of the corner, at other walls', () => {
  it('has its center 468.4 mm along the face at 75 degrees', () => {
    const face = facesAt(75, 1)[0]

    const pose = poseFor(pointFrom(face, 250, POINTER_OUT_MM), { degrees: 75 })

    const position = pointFrom(face, 468.4, HALF_DEPTH_MM)
    expectStack(pose, { degrees: 75 }, { position, degrees: 0 })
  })

  it('moves only past the end of a second wall too short to reach across the stack', () => {
    // The inner face of the second wall is 300 mm long, so its end lies 150 mm along the first.
    const faceLength = 300
    const face = facesAt(SIXTY, 1)[0]
    const figure = {
      degrees: SIXTY,
      secondLengthMm: faceLength + FACE_OFFSET_MM / Math.tan(radiansOf(SIXTY / 2)),
    }

    const pose = poseFor(pointFrom(face, 250, POINTER_OUT_MM), figure)

    const position = pointFrom(face, HALF_DEPTH_MM + faceLength / 2, HALF_DEPTH_MM)
    expectStack(pose, figure, { position, degrees: 0 })
  })

  const wall = (id: string, start: Point, end: Point) =>
    createWall(start, end, { id, thickness: WALL_THICKNESS_MM })
  /** The first wall is split 250 mm out by a wall on its far side, short of the pointer. */
  const splitWalls = [
    wall('wall-0', ORIGIN, { x: LONG_WALL_MM, y: 0 }),
    wall('wall-1', ORIGIN, {
      x: LONG_WALL_MM * Math.cos(radiansOf(SIXTY)),
      y: LONG_WALL_MM * Math.sin(radiansOf(SIXTY)),
    }),
    wall('wall-2', { x: 250, y: 0 }, { x: 250, y: -2000 }),
  ]

  it.each(faceOrders(wallFaceLines(floorOf(splitWalls))))(
    'is clear of the corner from a piece of its wall that does not reach the corner, faces $order',
    ({ ordered }) => {
      const face = facesAt(SIXTY, 1)[0]

      const pose = chimneyPoseAgainstWall(pointFrom(face, 400, POINTER_OUT_MM), {
        faces: ordered,
        toleranceMm: SNAP_RADIUS_MM,
      })

      expect(pose).toBeDefined()
      const position = pointFrom(face, CLEAR_ALONG_FACE_MM, HALF_DEPTH_MM)
      expectStack(pose!, { degrees: SIXTY }, { position, degrees: 0 })
    },
  )
})
