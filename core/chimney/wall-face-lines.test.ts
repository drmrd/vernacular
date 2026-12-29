import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { distance, rotatePoint } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { openPointsOffTheLines, starArbitrary, starWalls } from '../topology/open-face-test-support'
import { at, partitionEndingAt, wallOf } from '../topology/partition-end-test-support'
import { wallNetworkFor } from '../topology/wall-network-memo'
import { LONG_WALL_MM, ORIGIN, radiansOf } from './chimney-sharp-corner-test-support'
import { chimneyPoseAgainstWall } from './chimney-wall-snap'
import {
  closedRectangleWalls,
  RECTANGLE_EAST_MM as EAST_MM,
  SNAP_RADIUS_MM,
  WALL_THICKNESS_MM as THICKNESS_MM,
  floorOf,
} from './chimney-wall-test-support'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

const HALF_THICKNESS_MM = 100
const PROBE_MM = 10
const FREE_WALL_LENGTH_MM = 4000
const STAR_RUNS = 200
const STAR_SEED = 20261228

function lineBetween(
  lines: readonly WallFaceLine[],
  start: Point,
  end: Point,
): WallFaceLine | undefined {
  const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-6
  return lines.find((line) => near(line.start, start) && near(line.end, end))
}

function wallBodies(walls: readonly Wall[]): Point[][] {
  return wallNetworkFor(walls).footprints.map((f) => [f.aPlus, f.bPlus, f.bMinus, f.aMinus])
}

function insideSomeWall(point: Point, bodies: readonly Point[][]): boolean {
  return bodies.some((body) => pointInPolygon(point, body))
}

describe('wallFaceLines', () => {
  it('lists the inner and outer long face of every wall of a closed rectangle, and no end caps', () => {
    expect(wallFaceLines(floorOf(closedRectangleWalls()))).toHaveLength(8)
  })

  it('runs the south wall faces between the mitered corners, the positive face on the room side', () => {
    const lines = wallFaceLines(floorOf(closedRectangleWalls()))

    const positive = lineBetween(
      lines,
      { x: HALF_THICKNESS_MM, y: HALF_THICKNESS_MM },
      { x: EAST_MM - HALF_THICKNESS_MM, y: HALF_THICKNESS_MM },
    )
    const negative = lineBetween(
      lines,
      { x: EAST_MM + HALF_THICKNESS_MM, y: -HALF_THICKNESS_MM },
      { x: -HALF_THICKNESS_MM, y: -HALF_THICKNESS_MM },
    )

    expect(positive?.positiveSide).toBe(true)
    expect(negative?.positiveSide).toBe(false)
  })

  it('keeps the wall body on the right of every line and the open side on its left', () => {
    const walls = closedRectangleWalls()
    const bodies = wallBodies(walls)

    for (const { start, end } of wallFaceLines(floorOf(walls))) {
      const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
      const length = Math.hypot(end.x - start.x, end.y - start.y)
      const dx = (end.x - start.x) / length
      const dy = (end.y - start.y) / length
      const left = { x: middle.x - dy * PROBE_MM, y: middle.y + dx * PROBE_MM }
      const right = { x: middle.x + dy * PROBE_MM, y: middle.y - dx * PROBE_MM }

      expect(insideSomeWall(left, bodies)).toBe(false)
      expect(insideSomeWall(right, bodies)).toBe(true)
    }
  })

  it('gives a single free wall one line for each side, each the length of the wall', () => {
    const wall = createWall(
      { x: 0, y: 0 },
      { x: FREE_WALL_LENGTH_MM, y: 0 },
      { id: 'free', thickness: THICKNESS_MM },
    )

    const lines = wallFaceLines(floorOf([wall]))

    expect(lines).toHaveLength(2)
    expect(
      lineBetween(
        lines,
        { x: 0, y: HALF_THICKNESS_MM },
        { x: FREE_WALL_LENGTH_MM, y: HALF_THICKNESS_MM },
      )?.positiveSide,
    ).toBe(true)
    expect(
      lineBetween(
        lines,
        { x: FREE_WALL_LENGTH_MM, y: -HALF_THICKNESS_MM },
        { x: 0, y: -HALF_THICKNESS_MM },
      )?.positiveSide,
    ).toBe(false)
  })

  it('gives no lines when there are no walls', () => {
    expect(wallFaceLines(floorOf([]))).toEqual([])
  })
})

/** Each line as text, sorted, so that the order of the edges does not count. */
function lineKeys(lines: readonly WallFaceLine[]): string[] {
  const key = ({ x, y }: Point) => `(${Math.round(x)}, ${Math.round(y)})`
  return lines.map((line) => `${key(line.start)} ${key(line.end)} ${line.positiveSide}`).sort()
}

describe('wallFaceLines where a partition ends inside a wall', () => {
  it.each([20, 100, 150])(
    'lists the lines of a tee for a partition that ends %s mm past the center line',
    (end) => {
      const tee = lineKeys(wallFaceLines(floorOf(partitionEndingAt(at(0, 0)))))

      expect(tee).toHaveLength(6)
      expect(lineKeys(wallFaceLines(floorOf(partitionEndingAt(at(0, end)))))).toEqual(tee)
    },
  )
})

const THICK_HALF_MM = 305
const THIN_HALF_MM = 57
const SHARP_DEGREES = 35

/**
 * The pieces of the face of a 610 mm wall on the x axis that stay open where a 114 mm wall leaves
 * its start at 35 degrees, to the north for `side` 1 and to the south for -1.
 */
function openPiecesOfNearFace(side: 1 | -1): WallFaceLine[] {
  const angle = radiansOf(SHARP_DEGREES)
  const faceY = side * THICK_HALF_MM
  const footAt = (thinOffsetMm: number): Point =>
    at((THICK_HALF_MM * Math.cos(angle) + thinOffsetMm) / Math.sin(angle), faceY)
  const [outerFoot, innerFoot] = [footAt(-THIN_HALF_MM), footAt(THIN_HALF_MM)]
  return side === 1
    ? [
        { start: at(0, faceY), end: outerFoot, positiveSide: true },
        { start: innerFoot, end: at(LONG_WALL_MM, faceY), positiveSide: true },
      ]
    : [
        { start: at(LONG_WALL_MM, faceY), end: innerFoot, positiveSide: false },
        { start: outerFoot, end: at(0, faceY), positiveSide: false },
      ]
}

describe('wallFaceLines where a thin wall ends on the face of a thick one at a sharp corner', () => {
  it.each([
    { side: 1 as const, drawn: 'from the corner' },
    { side: 1 as const, drawn: 'to the corner' },
    { side: -1 as const, drawn: 'from the corner' },
    { side: -1 as const, drawn: 'to the corner' },
  ])(
    'leaves out the stretch under the end of a thin wall drawn $drawn on side $side',
    ({ side, drawn }) => {
      const farEnd = rotatePoint(at(LONG_WALL_MM, 0), ORIGIN, side * radiansOf(SHARP_DEGREES))
      const thinEnds: [Point, Point] =
        drawn === 'from the corner' ? [ORIGIN, farEnd] : [farEnd, ORIGIN]
      const walls = [
        wallOf('thick', [ORIGIN, at(LONG_WALL_MM, 0)], 2 * THICK_HALF_MM),
        wallOf('thin', thinEnds, 2 * THIN_HALF_MM),
      ]

      const onNearFace = wallFaceLines(floorOf(walls)).filter((line) =>
        [line.start, line.end].every((end) => Math.abs(end.y - side * THICK_HALF_MM) < 1e-6),
      )

      expect(lineKeys(onNearFace)).toEqual(lineKeys(openPiecesOfNearFace(side)))
    },
  )
})

describe('wallFaceLines where a face holds only part of the end of a thinner wall', () => {
  it('stops both outer faces of a corner at a partition that stands across it', () => {
    const walls = [
      wallOf('east', [ORIGIN, at(3000, 0)], 300),
      wallOf('north', [ORIGIN, at(0, 3000)], 300),
      wallOf('partition', [ORIGIN, at(-2121.32, -2121.32)], 2 * THIN_HALF_MM),
    ]

    const keys = lineKeys(wallFaceLines(floorOf(walls)))

    expect(keys).toHaveLength(6)
    expect(keys).toContain('(3000, -150) (-69, -150) false')
    expect(keys).toContain('(-150, -69) (-150, 3000) true')
  })

  it('stops a face at both corners of a mouth where a wall on the far side splits it', () => {
    const walls = [
      wallOf('thick', [ORIGIN, at(3000, 0)], 450),
      wallOf('thin', [ORIGIN, at(2121.32, 2121.32)], 2 * THIN_HALF_MM),
      wallOf('beyond', [at(200, 0), at(200, -3000)], 2 * THIN_HALF_MM),
    ]

    const keys = lineKeys(wallFaceLines(floorOf(walls)))

    expect(keys).toHaveLength(8)
    expect(keys).toContain('(0, 225) (144, 225) true')
    expect(keys).toContain('(306, 225) (3000, 225) true')
  })
})

describe('wallFaceLines where a stub inside a thick wall ends on the start of its face', () => {
  // The stub is 450 mm thick, so its end covers the north face of the thick wall from x = 0 to 450.
  const walls = [
    wallOf('thick', [ORIGIN, at(3000, 0)], 2 * THICK_HALF_MM),
    wallOf('stub', [at(225, THICK_HALF_MM), at(225, 105)], 450),
  ]
  const faces = wallFaceLines(floorOf(walls))

  it('has no line whose ends coincide at the start of the face', () => {
    const tooShort = faces.filter(({ start, end }) => distance(start, end) < LENGTH_TOLERANCE_MM)

    expect(tooShort).toEqual([])
  })

  it('stands a chimney beside the start of the face flush on the face that is left', () => {
    const pose = chimneyPoseAgainstWall(at(-60, THICK_HALF_MM), {
      faces,
      toleranceMm: SNAP_RADIUS_MM,
    })!

    expect(pose.position.x).toBeCloseTo(-THICK_HALF_MM)
    expect(pose.position.y).toBeCloseTo(THICK_HALF_MM)
    expect(pose.rotation).toBeCloseTo(Math.PI / 2)
  })
})

describe('wallFaceLines where walls leave one point', () => {
  it('has a line at each point of a face with open ground beside it', () => {
    fc.assert(
      fc.property(starArbitrary(), (arms) => {
        const walls = starWalls(arms)
        const lines = wallFaceLines(floorOf(walls)).map(({ start, end }) => [start, end] as const)

        expect(openPointsOffTheLines(walls, lines)).toEqual([])
      }),
      { numRuns: STAR_RUNS, seed: STAR_SEED },
    )
  })
})
