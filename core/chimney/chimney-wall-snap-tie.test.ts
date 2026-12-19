import { describe, expect, it } from 'vitest'
import {
  closedRectangleWalls,
  expectPose,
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
