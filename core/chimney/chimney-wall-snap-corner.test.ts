import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { radiansOf } from './chimney-sharp-corner-test-support'
import {
  closedRectangleWalls,
  expectPose,
  faceOrders,
  HALF_DEPTH_MM,
  PRECISION,
  SNAP_RADIUS_MM,
  tJunctionFaces,
  WALL_THICKNESS_MM,
  floorOf,
} from './chimney-wall-test-support'
import { chimneyPoseAgainstWall, type ChimneyWallSnapQuery } from './chimney-wall-snap'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

const CANT_RADIANS = Math.PI / 4
const FACE_OFFSET_MM = WALL_THICKNESS_MM / 2

function queryOver(walls: readonly Wall[]): ChimneyWallSnapQuery {
  return { faces: wallFaceLines(floorOf(walls)), toleranceMm: SNAP_RADIUS_MM }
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

function wallsAlong(
  points: readonly Point[],
  closed: boolean,
  thickness = WALL_THICKNESS_MM,
): Wall[] {
  const count = closed ? points.length : points.length - 1
  return Array.from({ length: count }, (_, index) =>
    createWall(points[index]!, points[(index + 1) % points.length]!, {
      id: `wall-${index}`,
      thickness,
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

  const besideTheCorners = [
    { pointer: { x: 300, y: 130 }, position: { x: 300, y: 405 }, rotation: 0 },
    { pointer: { x: 7700, y: 130 }, position: { x: 7700, y: 405 }, rotation: 0 },
    { pointer: { x: 130, y: 300 }, position: { x: 405, y: 300 }, rotation: Math.PI / 2 },
    { pointer: { x: 7870, y: 5700 }, position: { x: 7595, y: 5700 }, rotation: Math.PI / 2 },
  ]

  it.each(
    [7, 37, 123, 200].flatMap((turnDegrees) =>
      besideTheCorners.map((beside) => ({ ...beside, turnDegrees })),
    ),
  )(
    'sets the stack flush on the side beyond the snap radius in a room turned by $turnDegrees degrees, from $pointer.x, $pointer.y',
    ({ pointer, position, rotation, turnDegrees }) => {
      const turn = radiansOf(turnDegrees)
      const turned = (point: Point): Point => rotatePoint(point, { x: 0, y: 0 }, turn)

      const pose = chimneyPoseAgainstWall(turned(pointer), queryOver(closedRectangleWalls(turn)))

      expectPose(pose, turned(position), (rotation + turn) % Math.PI)
    },
  )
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
  const query: ChimneyWallSnapQuery = { faces: tJunctionFaces(), toleranceMm: SNAP_RADIUS_MM }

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

describe('chimneyPoseAgainstWall for a pointer in a wall near a corner', () => {
  it('sets the stack on the outer side when the pointer in the wall is nearer the outer face', () => {
    const pose = chimneyPoseAgainstWall({ x: 180, y: -20 }, queryOver(closedRectangleWalls()))

    expectPose(pose, { x: 180, y: -(FACE_OFFSET_MM + HALF_DEPTH_MM) }, 0)
  })

  it('keeps the stack outside a thin-walled building for a pointer just outside near a corner', () => {
    const thinWalls = wallsAlong(
      [
        { x: 0, y: 0 },
        { x: 8000, y: 0 },
        { x: 8000, y: 6000 },
        { x: 0, y: 6000 },
      ],
      true,
      100,
    )

    const pose = chimneyPoseAgainstWall({ x: 100, y: -60 }, queryOver(thinWalls))

    expectPose(pose, { x: 100, y: -(50 + HALF_DEPTH_MM) }, 0)
  })
})

describe('chimneyPoseAgainstWall at a junction, in every face order', () => {
  const faces = tJunctionFaces()
  const westOfBranch = { x: 3900 - HALF_DEPTH_MM, y: FACE_OFFSET_MM + HALF_DEPTH_MM }
  const eastOfBranch = { x: 4100 + HALF_DEPTH_MM, y: FACE_OFFSET_MM + HALF_DEPTH_MM }

  it.each(faceOrders(faces))(
    'gives the positive face of the branch for a pointer on its center line, faces $order',
    ({ ordered }) => {
      const pose = chimneyPoseAgainstWall(
        { x: 4000, y: 130 },
        {
          faces: ordered,
          toleranceMm: SNAP_RADIUS_MM,
        },
      )

      expectPose(pose, westOfBranch, Math.PI / 2)
    },
  )

  it.each(faceOrders(faces))(
    'sets the stack in the corner nearer the pointer when two corners are in range, faces $order',
    ({ ordered }) => {
      const query = { faces: ordered, toleranceMm: SNAP_RADIUS_MM }

      expectPose(chimneyPoseAgainstWall({ x: 3980, y: 130 }, query), westOfBranch, Math.PI / 2)
      expectPose(chimneyPoseAgainstWall({ x: 4020, y: 130 }, query), eastOfBranch, Math.PI / 2)
    },
  )
})

describe('chimneyPoseAgainstWall at the edge of the corner snap radius', () => {
  const query = queryOver(closedRectangleWalls())

  it.each([
    { x: 100 + SNAP_RADIUS_MM - 1, label: 'just inside', position: { x: 405, y: 405 } },
    { x: 100 + SNAP_RADIUS_MM, label: 'exactly at', position: { x: 405, y: 405 } },
    { x: 100 + SNAP_RADIUS_MM + 1, label: 'just outside', position: { x: 251, y: 405 } },
  ])('treats a pointer $label the radius of the inside corner accordingly', ({ x, position }) => {
    const pose = chimneyPoseAgainstWall({ x, y: 100 }, query)

    expectPose(pose, position, 0)
  })
})

describe('chimneyPoseAgainstWall where two faces end almost together', () => {
  const JOIN_GAP_ABOVE_MM = 1.1
  const JOIN_GAP_BELOW_MM = 0.9
  const JOIN_GAP_EXACT_MM = 1
  const POINTER: Point = { x: 150, y: 130 }

  function southAndWestFaces(gapMm: number): readonly WallFaceLine[] {
    return [
      { start: { x: 100, y: 100 }, end: { x: 7900, y: 100 }, positiveSide: true },
      { start: { x: 100, y: 5900 }, end: { x: 100, y: 100 + gapMm }, positiveSide: true },
    ]
  }

  it.each([
    { gapMm: JOIN_GAP_BELOW_MM, label: 'within a millimeter' },
    { gapMm: JOIN_GAP_EXACT_MM, label: 'exactly a millimeter apart' },
  ])('sets the stack into the corner when the ends are $label', ({ gapMm }) => {
    const pose = chimneyPoseAgainstWall(POINTER, {
      faces: southAndWestFaces(gapMm),
      toleranceMm: SNAP_RADIUS_MM,
    })

    expect(pose).toBeDefined()
    expect(Math.hypot(pose!.position.x - 405, pose!.position.y - 405)).toBeLessThan(1)
    expect(pose!.rotation).toBeCloseTo(0, PRECISION)
  })

  it('sets the stack flush on the side when the ends are more than a millimeter apart', () => {
    const pose = chimneyPoseAgainstWall(POINTER, {
      faces: southAndWestFaces(JOIN_GAP_ABOVE_MM),
      toleranceMm: SNAP_RADIUS_MM,
    })

    expectPose(pose, { x: POINTER.x, y: 405 }, 0)
  })
})
