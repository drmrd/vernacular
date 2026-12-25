import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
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

/** How far from the corner the pointer lies along a face, and out from it: in reach of the corner. */
const POINTER_ALONG_MM = 100
const POINTER_OUT_MM = 30

describe('a chimney stack in the inside corner of walls that meet at 60 degrees', () => {
  const ALONG_FACE_MM = 657.2
  const SIXTY = 60

  it.each([
    { nearer: 'first', face: 0, rotation: 0, turnDegrees: 0 },
    { nearer: 'second', face: 1, rotation: SIXTY, turnDegrees: 0 },
    { nearer: 'first', face: 0, rotation: 0, turnDegrees: 37 },
    { nearer: 'second', face: 1, rotation: SIXTY, turnDegrees: 37 },
  ])(
    'moves out along the $nearer face until it fits, turned by $turnDegrees degrees',
    ({ face, rotation, turnDegrees }) => {
      const figure = { degrees: SIXTY, turnDegrees }
      const faces = facesAt(SIXTY, 1)
      const snapped = faces[face]!

      const pose = poseFor(pointFrom(snapped, POINTER_ALONG_MM, POINTER_OUT_MM), figure)

      const position = pointFrom(snapped, ALONG_FACE_MM, HALF_DEPTH_MM)
      expectStack(pose, figure, { position, degrees: rotation })
      for (const wallFace of faces) {
        expect(depthBehind(wallFace, pose, turnDegrees)).toBeLessThanOrEqual(
          BEHIND_A_FACE_TOLERANCE_MM,
        )
      }
    },
  )

  it('moves only past the end of a second wall too short to reach across the stack', () => {
    // The inner face of the second wall is 300 mm long, so its end lies 150 mm along the first.
    const faceLength = 300
    const corner = facesAt(SIXTY, 1)[0]
    const figure = {
      degrees: SIXTY,
      secondLengthMm: faceLength + FACE_OFFSET_MM / Math.tan(radiansOf(SIXTY / 2)),
    }

    const pose = poseFor(pointFrom(corner, POINTER_ALONG_MM, POINTER_OUT_MM), figure)

    const pastTheEnd = HALF_DEPTH_MM + faceLength / 2
    const position = pointFrom(corner, pastTheEnd, HALF_DEPTH_MM)
    expectStack(pose, figure, { position, degrees: 0 })
  })
})

describe('a chimney stack in the inside corner of a straight wall that is in two pieces', () => {
  const ALONG_FACE_MM = 657.2
  const SPLIT_MM = 500
  const BRANCH_MM = 2000
  /** Two joints that both lie nearer the corner than the far side of the stack. */
  const [NEAR_JOINT_MM, FAR_JOINT_MM] = [400, 600]
  /** Half the stack, and the run of the second wall's face as far as the bend. */
  const ALONG_FACE_TO_THE_BEND_MM = 497.3
  const SIXTY = 60

  /** A point given by how far it lies along the second wall, and out from its outer side. */
  const bySecondWall = (alongMm: number, outMm = 0): Point =>
    rotatePoint({ x: alongMm, y: outMm }, ORIGIN, radiansOf(SIXTY))
  const wall = (id: string, start: Point, end: Point): Wall =>
    createWall(start, end, { id, thickness: WALL_THICKNESS_MM })
  const first = wall('wall-0', ORIGIN, { x: LONG_WALL_MM, y: 0 })

  const figures = [
    {
      secondWall: 'joined from outside by a third wall',
      walls: [
        first,
        wall('wall-1', ORIGIN, bySecondWall(LONG_WALL_MM)),
        wall('wall-2', bySecondWall(SPLIT_MM), bySecondWall(SPLIT_MM, BRANCH_MM)),
      ],
    },
    {
      secondWall: 'drawn as two collinear walls',
      walls: [
        first,
        wall('wall-1', ORIGIN, bySecondWall(SPLIT_MM)),
        wall('wall-2', bySecondWall(SPLIT_MM), bySecondWall(LONG_WALL_MM)),
      ],
    },
    {
      secondWall: 'drawn as three collinear walls',
      walls: [
        first,
        wall('wall-1', ORIGIN, bySecondWall(NEAR_JOINT_MM)),
        wall('wall-2', bySecondWall(NEAR_JOINT_MM), bySecondWall(FAR_JOINT_MM)),
        wall('wall-3', bySecondWall(FAR_JOINT_MM), bySecondWall(LONG_WALL_MM)),
      ],
    },
  ]

  it.each(
    figures.flatMap(({ secondWall, walls }) =>
      faceOrders(wallFaceLines(floorOf(walls))).map((faces) => ({ secondWall, ...faces })),
    ),
  )(
    'moves out until it fits beside the whole second wall, $secondWall, faces $order',
    ({ ordered }) => {
      const faces = facesAt(SIXTY, 1)

      const pose = chimneyPoseAgainstWall(pointFrom(faces[0], POINTER_ALONG_MM, POINTER_OUT_MM), {
        faces: ordered,
        toleranceMm: SNAP_RADIUS_MM,
      })

      const position = pointFrom(faces[0], ALONG_FACE_MM, HALF_DEPTH_MM)
      expectStack(pose!, { degrees: SIXTY }, { position, degrees: 0 })
      for (const wallFace of faces) {
        expect(depthBehind(wallFace, pose!, 0)).toBeLessThanOrEqual(BEHIND_A_FACE_TOLERANCE_MM)
      }
    },
  )

  it('moves no farther than the bend of a second wall that turns away before the stack ends', () => {
    const bend = bySecondWall(SPLIT_MM)
    const beyondTheBend = rotatePoint({ x: BRANCH_MM, y: 0 }, ORIGIN, radiansOf(2 * SIXTY))
    const walls = [
      first,
      wall('wall-1', ORIGIN, bend),
      wall('wall-2', bend, { x: bend.x + beyondTheBend.x, y: bend.y + beyondTheBend.y }),
    ]
    const face = facesAt(SIXTY, 1)[0]

    const pose = chimneyPoseAgainstWall(pointFrom(face, POINTER_ALONG_MM, POINTER_OUT_MM), {
      faces: wallFaceLines(floorOf(walls)),
      toleranceMm: SNAP_RADIUS_MM,
    })

    const position = pointFrom(face, ALONG_FACE_TO_THE_BEND_MM, HALF_DEPTH_MM)
    expectStack(pose!, { degrees: SIXTY }, { position, degrees: 0 })
  })
})

describe('a chimney stack in the inside corner of walls that meet at other angles', () => {
  it.each([
    { degrees: 75, alongFaceMm: 468.4 },
    { degrees: 90, alongFaceMm: HALF_DEPTH_MM },
    { degrees: 135, alongFaceMm: HALF_DEPTH_MM },
  ])(
    'has its center $alongFaceMm mm along the face at $degrees degrees',
    ({ degrees, alongFaceMm }) => {
      const face = facesAt(degrees, 1)[0]

      const pose = poseFor(pointFrom(face, POINTER_ALONG_MM, POINTER_OUT_MM), { degrees })

      const position = pointFrom(face, alongFaceMm, HALF_DEPTH_MM)
      expectStack(pose, { degrees }, { position, degrees: 0 })
    },
  )
})

describe('a chimney stack outside a corner', () => {
  it.each([60, 75, 135])(
    'keeps its end in line with the corner of the walls that meet at %i degrees',
    (degrees) => {
      const face = facesAt(degrees, -1)[0]

      const pose = poseFor(pointFrom(face, POINTER_ALONG_MM, POINTER_OUT_MM), { degrees })

      const position = pointFrom(face, HALF_DEPTH_MM, HALF_DEPTH_MM)
      expectStack(pose, { degrees }, { position, degrees: 0 })
    },
  )
})
