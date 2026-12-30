import { describe, expect, it } from 'vitest'

import { distance, rotatePoint } from '../geometry/point'
import { polygonArea } from '../geometry/polygon'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { cornersAtVertex } from './derivation-property-checks-test-support'
import { junctionFills } from './junction-fill'
import { deriveRooms } from './rooms'
import { wallFootprints, type WallFootprint } from './wall-footprint'
import { buildWallGraph } from './wall-graph'

const THICK = 610
const THIN = 114
const ORIGIN = { x: 0, y: 0 }
const DIGITS = 6
/** Areas in mm² of a few million agree to within 0.5. */
const AREA_DIGITS = 0

function wall(id: string, ends: readonly [Point, Point], thickness: number): Wall {
  return createWall(ends[0], ends[1], { id, thickness })
}

function derive(walls: readonly Wall[]) {
  const graph = buildWallGraph(walls)
  const thicknesses = graph.edges.map(
    (edge) => walls.find((each) => each.id === edge.wallId)?.thickness ?? 0,
  )
  return {
    graph,
    footprints: wallFootprints(graph, thicknesses),
    fills: junctionFills(graph, thicknesses),
  }
}

const cornersOf = ({ aPlus, aMinus, bPlus, bMinus }: WallFootprint): Point[] => [
  aPlus,
  aMinus,
  bPlus,
  bMinus,
]

/** The corners of every edge of one wall. */
function outlineOf(walls: readonly Wall[], wallId: string): Point[] {
  const { graph, footprints } = derive(walls)
  return footprints.flatMap((footprint, index) =>
    graph.edges[index]?.wallId === wallId ? cornersOf(footprint) : [],
  )
}

/** The two corners that the sole edge of a wall has at the origin. */
function cornersAtOrigin(walls: readonly Wall[], wallId: string): Point[] {
  const { graph, footprints } = derive(walls)
  const edgeIndex = graph.edges.findIndex((edge) => edge.wallId === wallId)
  const vertexIndex = graph.vertices.findIndex((vertex) => distance(vertex, ORIGIN) === 0)
  return cornersAtVertex(graph, footprints, { edgeIndex, vertexIndex })
}

/** The area of all footprints and fills together, which counts a gap or an overlap. */
function drawnArea(walls: readonly Wall[]): number {
  const { footprints, fills } = derive(walls)
  const outlines = footprints.map(({ aPlus, bPlus, bMinus, aMinus }) => [
    aPlus,
    bPlus,
    bMinus,
    aMinus,
  ])
  return [...outlines, ...fills.map((fill) => fill.polygon)].reduce(
    (sum, outline) => sum + Math.abs(polygonArea(outline)),
    0,
  )
}

const near = ({ x, y }: Point, digits = DIGITS) => ({
  x: expect.closeTo(x, digits) as number,
  y: expect.closeTo(y, digits) as number,
})

function expectPoints(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const point of expected) expect(actual).toContainEqual(near(point))
}

/** A thick wall that runs east to (2000, 0) and a thin one that runs north from there. */
const CORNER_WALLS = [
  wall('thick', [ORIGIN, { x: 2000, y: 0 }], THICK),
  wall(
    'thin',
    [
      { x: 2000, y: 0 },
      { x: 2000, y: 3000 },
    ],
    THIN,
  ),
]
const INNER_CORNER = { x: 2000 - THIN / 2, y: THICK / 2 }
const OUTER_CORNER = { x: 2000 + THIN / 2, y: -THICK / 2 }
const CORNER_OUTLINES = {
  thick: [{ x: 0, y: THICK / 2 }, { x: 0, y: -THICK / 2 }, INNER_CORNER, OUTER_CORNER],
  thin: [
    INNER_CORNER,
    OUTER_CORNER,
    { x: INNER_CORNER.x, y: 3000 },
    { x: OUTER_CORNER.x, y: 3000 },
  ],
}

describe('a thick and a thin wall at a right-angle corner', () => {
  it('share the inner and the outer corner, with no gap or overlap', () => {
    expectPoints(outlineOf(CORNER_WALLS, 'thick'), CORNER_OUTLINES.thick)
    expectPoints(outlineOf(CORNER_WALLS, 'thin'), CORNER_OUTLINES.thin)
    const corner = [
      { x: 0, y: -THICK / 2 },
      OUTER_CORNER,
      { x: OUTER_CORNER.x, y: 3000 },
      { x: INNER_CORNER.x, y: 3000 },
      INNER_CORNER,
      { x: 0, y: THICK / 2 },
    ]
    expect(drawnArea(CORNER_WALLS)).toBeCloseTo(Math.abs(polygonArea(corner)), AREA_DIGITS)
  })

  it('put their corners on the corners of the room outlines', () => {
    const corners = [ORIGIN, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }]
    const walls = corners.map((start, index) =>
      wall(`side-${index}`, [start, corners[(index + 1) % 4] as Point], index === 0 ? THICK : THIN),
    )

    const [room] = deriveRooms(walls)
    const outline = [...(room?.outerPolygon ?? []), ...(room?.clearPolygon ?? [])]

    const drawn = derive(walls).footprints.flatMap(cornersOf)
    expect(outline).toHaveLength(8)
    for (const corner of outline) {
      expect(drawn.filter((point) => distance(point, corner) < 1e-6)).toHaveLength(2)
    }
  })
})

const LEG_MM = 3000

/** Two walls from the origin with the angle `degrees` between them, the first one eastward. */
function bend(first: number, second: number, degrees: number): Wall[] {
  const angle = (degrees * Math.PI) / 180
  const far = { x: LEG_MM * Math.cos(angle), y: LEG_MM * Math.sin(angle) }
  return [
    wall('first', [ORIGIN, { x: LEG_MM, y: 0 }], first),
    wall('second', [ORIGIN, far], second),
  ]
}

/** The corners of a square end at the origin of a wall that leaves it at `degrees`. */
function squareEnd(thickness: number, degrees: number): Point[] {
  const angle = (degrees * Math.PI) / 180
  const across = { x: (-Math.sin(angle) * thickness) / 2, y: (Math.cos(angle) * thickness) / 2 }
  return [across, { x: -across.x, y: -across.y }]
}

/** Where the faces of a wall at `degrees` cross the line of the square end of an eastward wall. */
function onTheEndLine(thickness: number, degrees: number): Point[] {
  const reach = thickness / 2 / Math.abs(Math.cos((degrees * Math.PI) / 180))
  return [
    { x: 0, y: reach },
    { x: 0, y: -reach },
  ]
}

describe('a thick and a thin wall that meet at a bend', () => {
  it.each([
    { first: 450, second: 100, degrees: 80 },
    { first: THICK, second: THIN, degrees: 135 },
    { first: 200, second: 150, degrees: 165 },
  ])(
    'share their corners at $degrees degrees between $first and $second mm',
    ({ first, second, degrees }) => {
      const walls = bend(first, second, degrees)

      const corners = cornersAtOrigin(walls, 'first')

      expectPoints(cornersAtOrigin(walls, 'second'), corners)
      for (const square of squareEnd(first, 0)) expect(corners).not.toContainEqual(near(square))
    },
  )

  it('keep square ends at 5 degrees between 450 and 100 mm', () => {
    const walls = bend(450, 100, 5)

    expectPoints(cornersAtOrigin(walls, 'first'), squareEnd(450, 0))
    expectPoints(cornersAtOrigin(walls, 'second'), squareEnd(100, 5))
  })

  it.each([
    { first: THICK, second: THIN, degrees: 165 },
    { first: THICK, second: THIN, degrees: 160 },
    { first: 450, second: 100, degrees: 165 },
  ])(
    'end the thinner wall on the line of the thick end at $degrees degrees between $first and $second mm',
    ({ first, second, degrees }) => {
      const walls = bend(first, second, degrees)

      expectPoints(cornersAtOrigin(walls, 'first'), squareEnd(first, 0))
      expectPoints(cornersAtOrigin(walls, 'second'), onTheEndLine(second, degrees))
    },
  )

  it.each([1, 12, 19])(
    'share their corners at 135 degrees with the whole figure turned by %s degrees',
    (turn) => {
      const radians = (turn * Math.PI) / 180
      const walls = bend(THICK, THIN, 135).map((each) => ({
        ...each,
        end: rotatePoint(each.end, ORIGIN, radians),
      }))

      const corners = cornersAtOrigin(walls, 'first')

      expectPoints(cornersAtOrigin(walls, 'second'), corners)
      for (const square of squareEnd(THICK, turn)) expect(corners).not.toContainEqual(near(square))
    },
  )
})

const HALF_RUN = 3000

interface TeeShape {
  readonly through: number
  readonly partition: number
  readonly degrees: number
}

/** A straight wall along the x axis and a partition of `length` that leaves it at `degrees`. */
function tee({ through, partition, degrees }: TeeShape): Wall[] {
  const angle = (degrees * Math.PI) / 180
  const far = { x: LEG_MM * Math.cos(angle), y: LEG_MM * Math.sin(angle) }
  const run = [
    { x: -HALF_RUN, y: 0 },
    { x: HALF_RUN, y: 0 },
  ] as const
  return [wall('through', run, through), wall('partition', [ORIGIN, far], partition)]
}

/** Where the two sides of the partition of a tee cross the near face of the straight wall. */
function faceCorners({ through, partition, degrees }: TeeShape): [Point, Point] {
  const angle = (degrees * Math.PI) / 180
  const y = through / 2
  const middle = y / Math.tan(angle)
  const reach = partition / 2 / Math.sin(angle)
  return [
    { x: middle - reach, y },
    { x: middle + reach, y },
  ]
}

function partitionOutline(shape: TeeShape): Point[] {
  const angle = (shape.degrees * Math.PI) / 180
  const far = { x: LEG_MM * Math.cos(angle), y: LEG_MM * Math.sin(angle) }
  const freeEnd = squareEnd(shape.partition, shape.degrees).map((corner) => ({
    x: far.x + corner.x,
    y: far.y + corner.y,
  }))
  return [...faceCorners(shape), ...freeEnd]
}

describe('a thick and a thin wall at a tee', () => {
  it.each([
    { through: THICK, partition: THIN, degrees: 90 },
    { through: THIN, partition: THICK, degrees: 90 },
    { through: THICK, partition: THIN, degrees: 30 },
    { through: THIN, partition: THICK, degrees: 30 },
    { through: THICK, partition: THIN, degrees: 150 },
    { through: THIN, partition: THICK, degrees: 150 },
  ])(
    'ends a $partition mm wall on the near face of a $through mm wall at $degrees degrees',
    (shape) => {
      const walls = tee(shape)

      expectPoints(outlineOf(walls, 'partition'), partitionOutline(shape))
      const [fill, ...others] = derive(walls).fills
      expect(others).toEqual([])
      expectPoints(fill?.polygon ?? [], [...faceCorners(shape), { x: 0, y: -shape.through / 2 }])
      const acrossTheFace = shape.through / 2 / Math.sin((shape.degrees * Math.PI) / 180)
      expect(drawnArea(walls)).toBeCloseTo(
        2 * HALF_RUN * shape.through + shape.partition * (LEG_MM - acrossTheFace),
        AREA_DIGITS,
      )
    },
  )

  it('ends a partition that starts within the length tolerance of a wall on its near face', () => {
    const shape = { through: THICK, partition: THIN, degrees: 30 }
    const walls = tee(shape).map((each) =>
      each.id === 'partition' ? { ...each, start: { x: 0, y: 0.0005 } } : each,
    )

    const corners = outlineOf(walls, 'partition')

    for (const corner of faceCorners(shape)) expect(corners).toContainEqual(near(corner, 2))
  })
})

const TURNS = [
  { which: 'neither wall', turned: [false, false] },
  { which: 'the first wall', turned: [true, false] },
  { which: 'the second wall', turned: [false, true] },
  { which: 'both walls', turned: [true, true] },
]
const DRAWINGS = ['in order', 'backwards'].flatMap((listed) =>
  TURNS.map((turn) => ({ listed, ...turn })),
)

function redraw(walls: readonly Wall[], { listed, turned }: (typeof DRAWINGS)[number]): Wall[] {
  const drawn = walls.map((each, index) =>
    turned[index] ? { ...each, start: each.end, end: each.start } : each,
  )
  return listed === 'backwards' ? drawn.reverse() : drawn
}

describe('the outline where a thick and a thin wall join', () => {
  it.each(DRAWINGS)(
    'is the same with the walls listed $listed and $which drawn end to start',
    (drawing) => {
      const corner = redraw(CORNER_WALLS, drawing)
      const shape = { through: THICK, partition: THIN, degrees: 30 }

      expectPoints(outlineOf(corner, 'thick'), CORNER_OUTLINES.thick)
      expectPoints(outlineOf(corner, 'thin'), CORNER_OUTLINES.thin)
      expectPoints(outlineOf(redraw(tee(shape), drawing), 'partition'), partitionOutline(shape))
    },
  )
})
