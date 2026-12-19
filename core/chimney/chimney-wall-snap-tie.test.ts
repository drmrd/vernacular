import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { Point } from '../model/types'
import {
  closedRectangleWalls,
  expectPose,
  faceOrders,
  HALF_DEPTH_MM,
  SNAP_RADIUS_MM,
} from './chimney-wall-test-support'
import { chimneyPoseAgainstWall } from './chimney-wall-snap'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

const faces = wallFaceLines(closedRectangleWalls())
const inEitherOrder = [
  { order: 'as built', ordered: faces },
  { order: 'reversed', ordered: [...faces].reverse() },
]

describe('chimneyPoseAgainstWall for a pointer equally far from two faces', () => {
  const cases = [
    { name: 'beyond the outside corner, leaning west', x: -240, y: -110, at: [-405, 205], turn: 1 },
    {
      name: 'beyond the outside corner, leaning south',
      x: -110,
      y: -240,
      at: [205, -405],
      turn: 0,
    },
    { name: 'on the outside bisector', x: -150, y: -150, at: [205, -405], turn: 0 },
    { name: 'on the inside bisector', x: 130, y: 130, at: [405, 405], turn: 0 },
    { name: 'in the corner block of the walls', x: 90, y: 50, at: [405, 405], turn: 1 },
  ]

  it.each(
    cases.flatMap((tieCase) => inEitherOrder.map((faceOrder) => ({ ...tieCase, ...faceOrder }))),
  )('settles the face for a pointer $name, faces $order', ({ x, y, at, turn, ordered }) => {
    const pose = chimneyPoseAgainstWall({ x, y }, { faces: ordered, toleranceMm: SNAP_RADIUS_MM })

    expectPose(pose, { x: at[0]!, y: at[1]! }, (turn * Math.PI) / 2)
  })
})

function wallBetween(id: string, start: Point, end: Point) {
  return createWall(start, end, { id, thickness: 200 })
}

const mainWall = wallBetween('wall-main', { x: 0, y: 0 }, { x: 8000, y: 0 })
const tJunctionFaces = wallFaceLines([
  mainWall,
  wallBetween('wall-branch', { x: 4000, y: 0 }, { x: 4000, y: 3000 }),
])
const crossingFaces = wallFaceLines([
  mainWall,
  wallBetween('wall-cross', { x: 4000, y: -3000 }, { x: 4000, y: 3000 }),
])

// Plan y is north and plan x is east, so "north" is larger y and "west" is smaller x.
describe('chimneyPoseAgainstWall for a pointer on the center line of a wall at a junction', () => {
  const cases = [
    {
      name: 'in the main wall of a T junction (4000, 50): north face of the main wall',
      faces: tJunctionFaces,
      pointer: { x: 4000, y: 50 },
      position: { x: 3595, y: 405 },
      rotation: 0,
    },
    {
      name: 'in the main wall of a crossing (3950, 0): the farther north piece of the west face',
      faces: crossingFaces,
      pointer: { x: 3950, y: 0 },
      position: { x: 3595, y: 405 },
      rotation: Math.PI / 2,
    },
    {
      name: 'in the main wall of a crossing (4100, 0): the farther north piece of the east face',
      faces: crossingFaces,
      pointer: { x: 4100, y: 0 },
      position: { x: 4405, y: 405 },
      rotation: Math.PI / 2,
    },
    {
      name: 'at the center of a crossing (4000, 0): the main wall, then the farther west piece',
      faces: crossingFaces,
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
    'picks the face with the nearest point farther north, then farther west, for a pointer $name, faces $order',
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

  it.each([
    { name: 'the start', pointer: { x: 60, y: 40 }, position: { x: HALF_DEPTH_MM, y: 305 } },
    { name: 'the end', pointer: { x: 140, y: 40 }, position: { x: -105, y: 305 } },
  ])('sets the stack in the corner at $name of the face nearer the pointer', (end) => {
    for (const sign of [1, -1]) {
      const pointer = { x: end.pointer.x * sign, y: end.pointer.y * sign }
      const query = { faces: stub(sign), toleranceMm: SNAP_RADIUS_MM }

      const pose = chimneyPoseAgainstWall(pointer, query)

      expect(pose).toBeDefined()
      expect(pose!.position.x).toBeCloseTo(end.position.x * sign, 6)
      expect(pose!.position.y).toBeCloseTo(end.position.y * sign, 6)
      expect(Math.sin(pose!.rotation)).toBeCloseTo(0, 6)
    }
  })
})
