import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { closedRectangleWalls, WALL_THICKNESS_MM } from './chimney-wall-test-support'
import { chimneyPoseAgainstWall, type ChimneyWallSnapQuery } from './chimney-wall-snap'
import { wallFaceLines } from './wall-face-lines'

const SNAP_RADIUS_MM = 150
const HALF_DEPTH_MM = 305
const PRECISION = 6
const CANT_RADIANS = Math.PI / 4
const FACE_OFFSET_MM = WALL_THICKNESS_MM / 2

function queryOver(walls: readonly Wall[]): ChimneyWallSnapQuery {
  return { faces: wallFaceLines(walls), toleranceMm: SNAP_RADIUS_MM }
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

function footprintCorners(position: Point, rotation: number): Point[] {
  return [
    { x: -HALF_DEPTH_MM, y: -HALF_DEPTH_MM },
    { x: HALF_DEPTH_MM, y: -HALF_DEPTH_MM },
    { x: HALF_DEPTH_MM, y: HALF_DEPTH_MM },
    { x: -HALF_DEPTH_MM, y: HALF_DEPTH_MM },
  ].map((local) =>
    rotatePoint({ x: position.x + local.x, y: position.y + local.y }, position, rotation),
  )
}

function wallsAlong(points: readonly Point[], closed: boolean): Wall[] {
  const count = closed ? points.length : points.length - 1
  return Array.from({ length: count }, (_, index) =>
    createWall(points[index]!, points[(index + 1) % points.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

describe('chimneyPoseAgainstWall at the corners of a rectangle', () => {
  const query = queryOver(closedRectangleWalls())

  it.each([
    { pointer: { x: 150, y: 130 }, position: { x: 405, y: 405 }, rotation: 0 },
    { pointer: { x: 130, y: 150 }, position: { x: 405, y: 405 }, rotation: Math.PI / 2 },
  ])(
    'puts two sides of the stack on the two faces of the inside corner for a pointer at $pointer.x, $pointer.y',
    ({ pointer, position, rotation }) => {
      expectPose(chimneyPoseAgainstWall(pointer, query), position, rotation)
    },
  )

  it.each([
    { pointer: { x: -130, y: -60 }, position: { x: -405, y: 205 }, rotation: Math.PI / 2 },
    { pointer: { x: -60, y: -130 }, position: { x: 205, y: -405 }, rotation: 0 },
  ])(
    'puts the end of the stack in line with the other outer face at the outside corner for a pointer at $pointer.x, $pointer.y',
    ({ pointer, position, rotation }) => {
      expectPose(chimneyPoseAgainstWall(pointer, query), position, rotation)
    },
  )

  it('sets the stack flush on the side, not in the corner, for a pointer beyond the snap radius of the corner', () => {
    const pose = chimneyPoseAgainstWall({ x: 300, y: 130 }, query)

    expectPose(pose, { x: 300, y: 405 }, 0)
  })
})

describe('chimneyPoseAgainstWall at a 135 degree corner', () => {
  const cornerX = 4000 - FACE_OFFSET_MM * Math.tan(Math.PI / 8)
  const corner: Point = { x: cornerX, y: FACE_OFFSET_MM }
  const query = queryOver(
    wallsAlong(
      [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 5000, y: 1000 },
        { x: 5000, y: 4000 },
        { x: 0, y: 4000 },
      ],
      true,
    ),
  )

  function expectCornerOnFootprint(pose: ReturnType<typeof chimneyPoseAgainstWall>): void {
    const nearest = Math.min(
      ...footprintCorners(pose!.position, pose!.rotation).map((point) =>
        Math.hypot(point.x - corner.x, point.y - corner.y),
      ),
    )
    expect(nearest).toBeLessThan(1e-6)
  }

  it('lines the stack up on the face nearer the pointer, with its end at the corner, on the straight side', () => {
    const pose = chimneyPoseAgainstWall({ x: corner.x - 40, y: corner.y + 10 }, query)

    expectPose(pose, { x: corner.x - HALF_DEPTH_MM, y: FACE_OFFSET_MM + HALF_DEPTH_MM }, 0)
    expectCornerOnFootprint(pose)
  })

  it('lines the stack up on the face nearer the pointer, with its end at the corner, on the canted side', () => {
    const pose = chimneyPoseAgainstWall({ x: corner.x + 10, y: corner.y + 40 }, query)

    expectPose(pose, { x: corner.x, y: FACE_OFFSET_MM + HALF_DEPTH_MM * Math.SQRT2 }, CANT_RADIANS)
    expectCornerOnFootprint(pose)
  })
})

describe('chimneyPoseAgainstWall where a wall meets the middle of another', () => {
  const query = queryOver(
    wallsAlong(
      [
        { x: 0, y: 0 },
        { x: 8000, y: 0 },
      ],
      false,
    ).concat(
      wallsAlong(
        [
          { x: 4000, y: 0 },
          { x: 4000, y: 3000 },
        ],
        false,
      ).map((wall) => ({ ...wall, id: 'wall-branch' })),
    ),
  )

  it('sets the stack into the inside corner of the junction', () => {
    const pose = chimneyPoseAgainstWall({ x: 3860, y: 130 }, query)

    expectPose(pose, { x: 3900 - HALF_DEPTH_MM, y: FACE_OFFSET_MM + HALF_DEPTH_MM }, 0)
  })

  it.each([4000, 4050, 3950])(
    'sets the stack flush on the straight outer side at x = %i, not into a corner between two collinear faces',
    (x) => {
      const pose = chimneyPoseAgainstWall({ x, y: -130 }, query)

      expectPose(pose, { x, y: -(FACE_OFFSET_MM + HALF_DEPTH_MM) }, 0)
    },
  )
})
