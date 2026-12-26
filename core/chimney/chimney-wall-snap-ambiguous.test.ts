import { describe, it } from 'vitest'
import {
  closedRectangleWalls,
  crossingFaces,
  expectPose,
  faceOrders,
  HALF_DEPTH_MM,
  SNAP_RADIUS_MM,
  tJunctionFaces,
  floorOf,
} from './chimney-wall-test-support'
import { chimneyPoseAgainstWall } from './chimney-wall-snap'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

const faces = wallFaceLines(floorOf(closedRectangleWalls()))

describe('chimneyPoseAgainstWall for a pointer equally far from two faces', () => {
  const cases = [
    {
      name: 'beyond the outside corner, leaning west',
      pointer: { x: -240, y: -110 },
      position: { x: -405, y: 205 },
      rotation: Math.PI / 2,
    },
    {
      name: 'beyond the outside corner, leaning south',
      pointer: { x: -110, y: -240 },
      position: { x: 205, y: -405 },
      rotation: 0,
    },
    {
      name: 'on the outside bisector',
      pointer: { x: -150, y: -150 },
      position: { x: 205, y: -405 },
      rotation: 0,
    },
    {
      name: 'on the inside bisector',
      pointer: { x: 130, y: 130 },
      position: { x: 405, y: 405 },
      rotation: 0,
    },
    {
      name: 'in the corner block of the walls',
      pointer: { x: 90, y: 50 },
      position: { x: 405, y: 405 },
      rotation: Math.PI / 2,
    },
  ]

  it.each(
    cases.flatMap((tieCase) =>
      faceOrders(faces).map((faceOrder) => ({ ...tieCase, ...faceOrder })),
    ),
  )(
    'settles the face for a pointer $name, faces $order',
    ({ pointer, position, rotation, ordered }) => {
      const pose = chimneyPoseAgainstWall(pointer, { faces: ordered, toleranceMm: SNAP_RADIUS_MM })

      expectPose(pose, position, rotation)
    },
  )
})

// Plan y is north and plan x is east, so "north" is larger y and "west" is smaller x.
describe('chimneyPoseAgainstWall for a pointer on the center line of a wall at a junction', () => {
  const cases = [
    {
      name: 'in the main wall of a T junction (4000, 50): north face of the main wall',
      faces: tJunctionFaces(),
      pointer: { x: 4000, y: 50 },
      position: { x: 3595, y: 405 },
      rotation: 0,
    },
    {
      name: 'in the main wall of a crossing (3950, 0): the farther north piece of the west face',
      faces: crossingFaces(),
      pointer: { x: 3950, y: 0 },
      position: { x: 3595, y: 405 },
      rotation: Math.PI / 2,
    },
    {
      name: 'in the main wall of a crossing (4100, 0): the farther north piece of the east face',
      faces: crossingFaces(),
      pointer: { x: 4100, y: 0 },
      position: { x: 4405, y: 405 },
      rotation: Math.PI / 2,
    },
    {
      name: 'at the center of a crossing (4000, 0): the main wall, then the farther west piece',
      faces: crossingFaces(),
      pointer: { x: 4000, y: 0 },
      position: { x: 3595, y: 405 },
      rotation: 0,
    },
  ]

  it.each(
    cases.flatMap((tieCase) =>
      faceOrders(tieCase.faces).map((faceOrder) => ({ ...tieCase, ...faceOrder })),
    ),
  )(
    'picks the farther north, then farther west, face for a pointer $name, faces $order',
    ({ pointer, position, rotation, ordered }) => {
      const pose = chimneyPoseAgainstWall(pointer, { faces: ordered, toleranceMm: SNAP_RADIUS_MM })

      expectPose(pose, position, rotation)
    },
  )
})

describe('chimneyPoseAgainstWall on a face shorter than the stack', () => {
  const stub = (sign: number): WallFaceLine[] => [
    { start: { x: 0, y: 300 * sign }, end: { x: 0, y: 0 }, positiveSide: true },
    { start: { x: 0, y: 0 }, end: { x: 200 * sign, y: 0 }, positiveSide: true },
    { start: { x: 200 * sign, y: 0 }, end: { x: 200 * sign, y: 300 * sign }, positiveSide: true },
  ]
  const ends = [
    { name: 'the start', pointer: { x: 60, y: 40 }, position: { x: HALF_DEPTH_MM, y: 305 } },
    { name: 'the end', pointer: { x: 140, y: 40 }, position: { x: -105, y: 305 } },
  ]

  it.each(
    [
      { sign: 1, turned: '' },
      { sign: -1, turned: ' and turned a half turn' },
    ].flatMap((orientation) => ends.map((end) => ({ ...orientation, ...end }))),
  )(
    'sets the stack in the corner at $name of the face nearer the pointer$turned',
    ({ sign, pointer, position }) => {
      const query = { faces: stub(sign), toleranceMm: SNAP_RADIUS_MM }

      const pose = chimneyPoseAgainstWall({ x: pointer.x * sign, y: pointer.y * sign }, query)

      expectPose(pose, { x: position.x * sign, y: position.y * sign }, 0)
    },
  )
})
