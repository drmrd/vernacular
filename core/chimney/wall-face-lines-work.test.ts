import fc from 'fast-check'
import { describe, expect, it, vi } from 'vitest'
import { signedDistance } from '../geometry/convex-clip'
import type * as ConvexClip from '../geometry/convex-clip'
import { distance } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import { pointOnSegment } from '../geometry/segment'
import type * as Segment from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import type { Point, Wall } from '../model/types'
import { at, turned, wallOf } from '../topology/partition-end-test-support'
import { planArbitrary } from '../topology/plan-arbitraries-test-support'
import { isPointFootprint, type WallFootprint } from '../topology/wall-footprint'
import { floorNetworkFor } from '../topology/wall-network-memo'
import { floorOf } from './chimney-wall-test-support'
import { wallFaceLines, type WallFaceLine } from './wall-face-lines'

vi.mock('../geometry/segment', async (importOriginal) => {
  const real = await importOriginal<typeof Segment>()
  return { ...real, pointOnSegment: vi.fn(real.pointOnSegment) }
})

vi.mock('../geometry/convex-clip', async (importOriginal) => {
  const real = await importOriginal<typeof ConvexClip>()
  return { ...real, signedDistance: vi.fn(real.signedDistance) }
})

const ROOM_MM = 3000
const NODES_ACROSS = 6
const BUILDING_WALLS = 100
const MOST_TESTS_PER_FACE = 12
const MOST_TESTS_PER_FACE_BESIDE_A_LONG_WALL = 3
const MOST_DISTANCES_PER_FACE = 30
const MOST_DISTANCES_PER_FACE_BESIDE_A_LONG_WALL = 170
const LONG_WALL_MM = 30000
const STUB_SPACING_MM = 300
const MOST_GROWTH_FOR_TWICE_THE_WALLS = 2.5
const RANDOM_PLANS = 50
const PROBE_IN_MM = 1
const SEED = 20261228

const THICK_MM = 450
const THIN_MM = 114
const FACE_Y = THICK_MM / 2
const HALF_THIN = THIN_MM / 2
const THICK_LENGTH_MM = 4000

/** One row of rooms: the walls along its south side and the walls that go up from there. */
function rowOfRooms(row: number): Wall[] {
  const y = row * ROOM_MM
  const columns = Array.from({ length: NODES_ACROSS }, (_, column) => column)
  const along = columns
    .slice(1)
    .map((column) =>
      wallOf(`along-${row}-${column}`, [at((column - 1) * ROOM_MM, y), at(column * ROOM_MM, y)]),
    )
  const up = columns.map((column) =>
    wallOf(`up-${row}-${column}`, [at(column * ROOM_MM, y), at(column * ROOM_MM, y + ROOM_MM)]),
  )
  return [...along, ...up]
}

/** The first `count` walls of a grid of rooms, five rooms across, in rows from the south. */
function buildingOf(count: number): Wall[] {
  const walls: Wall[] = []
  for (let row = 0; walls.length < count; row += 1) walls.push(...rowOfRooms(row))
  return walls.slice(0, count)
}

/** One long wall along the x axis and 99 short walls that stand clear of it, in a row beside it. */
function stubsBesideALongWall(): Wall[] {
  const stubs = Array.from({ length: BUILDING_WALLS - 1 }, (_, index) => {
    const x = (index + 1) * STUB_SPACING_MM
    return wallOf(`stub-${index}`, [at(x, ROOM_MM), at(x, 2 * ROOM_MM)])
  })
  return [wallOf('long', [at(0, 0), at(LONG_WALL_MM, 0)]), ...stubs]
}

function standingPieces(floor: ReturnType<typeof floorOf>): WallFootprint[] {
  return floorNetworkFor(floor).footprints.filter((piece) => !isPointFootprint(piece))
}

/**
 * How often the face lines of these walls ask whether a point lies on a segment, and how far a
 * point is from a side of a half-plane.
 */
function exactTestsFor(walls: readonly Wall[]) {
  const floor = floorOf(walls)
  const faces = 2 * standingPieces(floor).length
  vi.mocked(pointOnSegment).mockClear()
  vi.mocked(signedDistance).mockClear()
  wallFaceLines(floor)
  return {
    calls: vi.mocked(pointOnSegment).mock.calls.length,
    distances: vi.mocked(signedDistance).mock.calls.length,
    faces,
  }
}

type End = readonly [Point, Point]

function cutBy(line: WallFaceLine, end: End): WallFaceLine[] {
  const onLine = (corner: Point) =>
    pointOnSegment(corner, line.start, line.end, LENGTH_TOLERANCE_MM)
  if (!end.every(onLine)) return [line]
  const [near, far] = [...end].sort(
    (one, other) => distance(line.start, one) - distance(line.start, other),
  ) as [Point, Point]
  return [
    { ...line, end: near },
    { ...line, start: far },
  ]
}

/**
 * The face lines found the plain way: each face of each piece against each end of each piece, and
 * then without the lines of which only one point is left.
 */
function plainFaceLines(floor: ReturnType<typeof floorOf>): WallFaceLine[] {
  const pieces = standingPieces(floor)
  const ends = pieces.flatMap(({ aPlus, aMinus, bPlus, bMinus }): End[] => [
    [aPlus, aMinus],
    [bPlus, bMinus],
  ])
  const faces = pieces.flatMap(({ aPlus, aMinus, bPlus, bMinus }): WallFaceLine[] => [
    { start: aPlus, end: bPlus, positiveSide: true },
    { start: bMinus, end: aMinus, positiveSide: false },
  ])
  return faces
    .flatMap((face) =>
      ends.reduce((lines, end) => lines.flatMap((line) => cutBy(line, end)), [face]),
    )
    .filter(({ start, end }) => !pointsCoincide(start, end))
}

const thickWall = (): Wall => wallOf('thick', [at(0, 0), at(THICK_LENGTH_MM, 0)], THICK_MM)

/** A thick wall and a thin wall that leaves its start at 45 degrees, both 3000 mm long. */
const sharpCorner = (): Wall[] => [
  wallOf('thick', [at(0, 0), at(3000, 0)], THICK_MM),
  wallOf('thin', [at(0, 0), at(2121.32, 2121.32)], THIN_MM),
]

/** A thick wall with a thin wall at each end, both at a sharp corner on its north face. */
const twoThinWallsOnOneFace = (): Wall[] => [
  thickWall(),
  wallOf('west', [at(0, 0), at(707.107, 707.107)], THIN_MM),
  wallOf('east', [at(THICK_LENGTH_MM, 0), at(THICK_LENGTH_MM - 707.107, 707.107)], THIN_MM),
]

/**
 * Whether a piece stands over one end of a plain line, on the open side of the face. The plain way
 * knows only the ends that lie on a face whole, so such a floor has less to draw than it finds.
 */
function hidesAnEndOfSomeLine(floor: ReturnType<typeof floorOf>): boolean {
  const rings = standingPieces(floor).map((p) => [p.aPlus, p.bPlus, p.bMinus, p.aMinus])
  return plainFaceLines(floor).some(({ start, end }) => {
    const length = distance(start, end)
    const along = at((end.x - start.x) / length, (end.y - start.y) / length)
    const inward = Math.min(PROBE_IN_MM, length / 2)
    return [inward, length - inward].some((t) => {
      const x = start.x + along.x * t - along.y * LENGTH_TOLERANCE_MM
      const y = start.y + along.y * t + along.x * LENGTH_TOLERANCE_MM
      return rings.some((ring) => pointInPolygon(at(x, y), ring))
    })
  })
}

/** Each line, turned back by `degrees` and rounded to the millimeter, sorted. */
function lineKeys(lines: readonly WallFaceLine[], degrees = 0): string[] {
  const back = turned(-degrees)
  return lines
    .map(({ start, end }) => {
      const [ends] = back.shapes([[start, end]]) as [Point[]]
      return ends.map(({ x, y }) => `(${Math.round(x)}, ${Math.round(y)})`).join(' ')
    })
    .sort()
}

describe('the work of finding the wall face lines of a floor', () => {
  it('does at most 12 point tests and 30 distances for each face of a building of 100 walls', () => {
    const { calls, distances, faces } = exactTestsFor(buildingOf(BUILDING_WALLS))

    expect(faces).toBeGreaterThanOrEqual(2 * BUILDING_WALLS)
    expect(calls).toBeGreaterThan(0)
    expect(calls).toBeLessThanOrEqual(MOST_TESTS_PER_FACE * faces)
    expect(distances).toBeGreaterThan(0)
    expect(distances).toBeLessThanOrEqual(MOST_DISTANCES_PER_FACE * faces)
  })

  it('does at most 3 point tests and 170 distances for each face beside a long slanted wall', () => {
    // Turned by 45 degrees, the box of each face of the long wall holds the short walls beside it.
    const { calls, distances, faces } = exactTestsFor(turned(45).walls(stubsBesideALongWall()))

    expect(faces).toBeGreaterThanOrEqual(2 * BUILDING_WALLS)
    expect(calls).toBeGreaterThan(0)
    expect(calls).toBeLessThanOrEqual(MOST_TESTS_PER_FACE_BESIDE_A_LONG_WALL * faces)
    expect(distances).toBeGreaterThan(0)
    expect(distances).toBeLessThanOrEqual(MOST_DISTANCES_PER_FACE_BESIDE_A_LONG_WALL * faces)
  })

  it('does at most 2.5 times the tests for a building with twice the walls', () => {
    const small = exactTestsFor(buildingOf(BUILDING_WALLS))
    const large = exactTestsFor(buildingOf(2 * BUILDING_WALLS))

    expect(large.calls).toBeLessThanOrEqual(MOST_GROWTH_FOR_TWICE_THE_WALLS * small.calls)
    expect(large.distances).toBeLessThanOrEqual(MOST_GROWTH_FOR_TWICE_THE_WALLS * small.distances)
  })
})

describe('the wall face lines of a floor beside testing every face against every end', () => {
  it.each([
    { plan: 'a building of 100 walls', walls: buildingOf(BUILDING_WALLS), count: 200 },
    { plan: 'a sharp corner of a thick and a thin wall', walls: sharpCorner(), count: 5 },
    { plan: 'two thin walls on one face', walls: twoThinWallsOnOneFace(), count: 8 },
  ])('gives the same lines in the same order for $plan', ({ walls, count }) => {
    const floor = floorOf(walls)

    const lines = wallFaceLines(floor)

    expect(lines).toHaveLength(count)
    expect(lines).toEqual(plainFaceLines(floor))
  })

  it('gives the same lines in the same order for random plans', () => {
    fc.assert(
      fc.property(planArbitrary(), ({ walls }) => {
        const floor = floorOf(walls)
        fc.pre(!hidesAnEndOfSomeLine(floor))

        expect(wallFaceLines(floor)).toEqual(plainFaceLines(floor))
      }),
      { numRuns: RANDOM_PLANS, seed: SEED },
    )
  })
})

describe('the wall face lines of a floor beside a wall end that is close to a face', () => {
  it.each([0, 30])(
    'stops a face at a wall end within the length tolerance beside it, turned %s degrees',
    (degrees) => {
      const gapY = FACE_Y + LENGTH_TOLERANCE_MM / 2
      const stub = wallOf('stub', [at(2000, 1500), at(2000, gapY)], THIN_MM)

      const lines = wallFaceLines(floorOf(turned(degrees).walls([thickWall(), stub])))

      const keys = lineKeys(lines, degrees)
      expect(keys).toHaveLength(5)
      expect(keys).toContain(`(0, ${FACE_Y}) (${2000 - HALF_THIN}, ${FACE_Y})`)
      expect(keys).toContain(`(${2000 + HALF_THIN}, ${FACE_Y}) (${THICK_LENGTH_MM}, ${FACE_Y})`)
    },
  )

  it('keeps a face whole where a wall end shares only one corner point with it', () => {
    // The stub leaves at 60 degrees, so its end is slanted and only its lower corner is on the face.
    const lower = at(2000, FACE_Y)
    const along = { x: 0.5, y: Math.sqrt(3) / 2 }
    const middle = at(lower.x - along.y * HALF_THIN, lower.y + along.x * HALF_THIN)
    const far = at(middle.x + along.x * 1500, middle.y + along.y * 1500)
    const stub = wallOf('stub', [far, middle], THIN_MM)

    const lines = lineKeys(wallFaceLines(floorOf([thickWall(), stub])))

    expect(lines).toHaveLength(4)
    expect(lines).toContain(`(0, ${FACE_Y}) (${THICK_LENGTH_MM}, ${FACE_Y})`)
  })
})
