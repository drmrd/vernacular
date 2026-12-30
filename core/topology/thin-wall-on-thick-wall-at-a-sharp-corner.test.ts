import { describe, expect, it } from 'vitest'

import { distance, rotatePoint } from '../geometry/point'
import { polygonArea } from '../geometry/polygon'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { cornersAtVertex } from './derivation-property-checks-test-support'
import { junctionFills } from './junction-fill'
import { wallFootprints } from './wall-footprint'
import { buildWallGraph } from './wall-graph'

const ORIGIN = { x: 0, y: 0 }
const LEG_MM = 3000
const DIGITS = 6
/** Areas in mm² of a few million agree to within 0.5. */
const AREA_DIGITS = 0

interface Corner {
  readonly thick: number
  readonly thin: number
  /** The angle between the two walls. */
  readonly degrees: number
}

const radians = (degrees: number): number => (degrees * Math.PI) / 180

const polar = (length: number, degrees: number): Point => ({
  x: length * Math.cos(radians(degrees)),
  y: length * Math.sin(radians(degrees)),
})

/** A thick wall that runs east from the origin and a thin one that leaves the origin at the angle. */
function cornerOf({ thick, thin, degrees }: Corner, thinLength = LEG_MM): Wall[] {
  return [
    createWall(ORIGIN, { x: LEG_MM, y: 0 }, { id: 'thick', thickness: thick }),
    createWall(ORIGIN, polar(thinLength, degrees), { id: 'thin', thickness: thin }),
  ]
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

const near = ({ x, y }: Point) => ({
  x: expect.closeTo(x, DIGITS) as number,
  y: expect.closeTo(y, DIGITS) as number,
})

function expectPoints(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const point of expected) expect(actual).toContainEqual(near(point))
}

/** The square end of the thick wall at the origin. */
const squareEnd = ({ thick }: Corner): Point[] => [
  { x: 0, y: thick / 2 },
  { x: 0, y: -thick / 2 },
]

/** Where the two faces of the thin wall cross the face of the thick wall that lies toward it. */
function onNearFace({ thick, thin, degrees }: Corner): Point[] {
  const y = thick / 2
  const middle = y / Math.tan(radians(degrees))
  const reach = thin / 2 / Math.sin(radians(degrees))
  return [
    { x: middle - reach, y },
    { x: middle + reach, y },
  ]
}

/** The corner on the inner side that both walls share, and the one opposite to it. */
function sharedCorners({ thick, thin, degrees }: Corner): Point[] {
  const along = polar(1, degrees)
  const sine = Math.sin(radians(degrees))
  const inner = { x: (thin / 2 + (thick / 2) * along.x) / sine, y: thick / 2 }
  return [inner, { x: -inner.x, y: -inner.y }]
}

function expectThinWallOnNearFace(walls: readonly Wall[], corner: Corner): void {
  expectPoints(cornersAtOrigin(walls, 'thick'), squareEnd(corner))
  expectPoints(cornersAtOrigin(walls, 'thin'), onNearFace(corner))
}

function expectSharedCorners(walls: readonly Wall[], corner: Corner): void {
  expectPoints(cornersAtOrigin(walls, 'thick'), sharedCorners(corner))
  expectPoints(cornersAtOrigin(walls, 'thin'), sharedCorners(corner))
}

// The square end of the thick wall reaches past the far face of the thin one below 75.3 degrees
// for 450 and 114 mm, 67.7 for 300 and 114, 48.2 for 300 and 200, and 81.5 for 610 and 90.
describe('a thin wall that meets a thick one at a sharp corner', () => {
  it.each<Corner>([
    { thick: 450, thin: 114, degrees: 20 },
    { thick: 450, thin: 114, degrees: 45 },
    { thick: 450, thin: 114, degrees: 60 },
    { thick: 450, thin: 114, degrees: 75 },
    { thick: 300, thin: 114, degrees: 30 },
    { thick: 300, thin: 200, degrees: 45 },
    { thick: 610, thin: 90, degrees: 80 },
  ])(
    'ends on the near face of the square end, at $degrees degrees between $thick and $thin mm',
    (corner) => {
      const walls = cornerOf(corner)

      expectThinWallOnNearFace(walls, corner)
      expect(derive(walls).fills).toEqual([])
      const acrossTheFace = corner.thick / 2 / Math.sin(radians(corner.degrees))
      expect(drawnArea(walls)).toBeCloseTo(
        LEG_MM * corner.thick + corner.thin * (LEG_MM - acrossTheFace),
        AREA_DIGITS,
      )
    },
  )

  it.each([
    { listed: 'in order', turned: [false, false] },
    { listed: 'in order', turned: [true, false] },
    { listed: 'in order', turned: [false, true] },
    { listed: 'backwards', turned: [false, false] },
    { listed: 'backwards', turned: [true, true] },
  ])('ends the same with the walls listed $listed and drawn end to start: $turned', (drawing) => {
    const corner = { thick: 450, thin: 114, degrees: 30 }
    const drawn = cornerOf(corner).map((each, index) =>
      drawing.turned[index] ? { ...each, start: each.end, end: each.start } : each,
    )

    expectThinWallOnNearFace(drawing.listed === 'backwards' ? drawn.reverse() : drawn, corner)
  })

  it.each([0, 12, 143])('ends the same on the other side, turned by %s degrees', (turn) => {
    const corner = { thick: 450, thin: 114, degrees: 30 }
    const placed = (point: Point): Point =>
      rotatePoint({ x: point.x, y: -point.y }, ORIGIN, radians(turn))
    const walls = cornerOf(corner).map((each) => ({ ...each, end: placed(each.end) }))

    expectPoints(cornersAtOrigin(walls, 'thick'), squareEnd(corner).map(placed))
    expectPoints(cornersAtOrigin(walls, 'thin'), onNearFace(corner).map(placed))
  })
})

describe('a thick and a thin wall whose shared corner leaves the thick wall whole', () => {
  it.each<Corner>([
    { thick: 450, thin: 114, degrees: 76 },
    { thick: 450, thin: 114, degrees: 90 },
    { thick: 450, thin: 100, degrees: 80 },
    { thick: 300, thin: 200, degrees: 50 },
    { thick: 300, thin: 114, degrees: 70 },
    { thick: 450, thin: 114, degrees: 120 },
  ])('share their corners at $degrees degrees between $thick and $thin mm', (corner) => {
    expectSharedCorners(cornerOf(corner), corner)
  })

  it('share their corners where the square end stops within the tolerance of the far face', () => {
    const corner = { thick: 400, thin: 199.999, degrees: 60 }

    expectSharedCorners(cornerOf(corner), corner)
  })

  // The wall along 1800 and 2400 mm leaves at a cosine of 0.6, so the square end of 250 mm stops
  // 150 mm out, which is the far face of the thin wall and the tolerance of a micrometer.
  it('share their corners where the square end stops exactly at the tolerance', () => {
    const corner = { thick: 500, thin: 299.998, degrees: (Math.atan2(4, 3) * 180) / Math.PI }
    const thin = createWall(ORIGIN, { x: 1800, y: 2400 }, { id: 'thin', thickness: corner.thin })

    expectSharedCorners([cornerOf(corner)[0] as Wall, thin], corner)
  })

  it.each<Corner>([
    { thick: 300, thin: 300, degrees: 30 },
    { thick: 300, thin: 300, degrees: 45 },
    { thick: 300, thin: 300, degrees: 60 },
    { thick: 114, thin: 114, degrees: 30 },
  ])('share their corners at $degrees degrees between two walls of $thick mm', (corner) => {
    expectSharedCorners(cornerOf(corner), corner)
  })
})

describe('a sharp corner of a thick and a thin wall that keeps the corners of other rules', () => {
  it('keeps both ends square beyond the miter limit', () => {
    const corner = { thick: 450, thin: 114, degrees: 15 }
    const walls = cornerOf(corner)
    const across = polar(corner.thin / 2, corner.degrees + 90)

    expectPoints(cornersAtOrigin(walls, 'thick'), squareEnd(corner))
    expectPoints(cornersAtOrigin(walls, 'thin'), [across, { x: -across.x, y: -across.y }])
  })

  // The shared inner corner lies 312 mm along the thin wall, past its free end, so that face of the
  // thin wall would run backward. Both of its corners lie where the free end crosses the joint.
  it('cuts a short thin wall that cannot reach the near face back to its free end', () => {
    const corner = { thick: 300, thin: 200, degrees: 45 }
    const length = 200
    const walls = cornerOf(corner, length)
    const [inner, outer] = sharedCorners(corner) as [Point, Point]
    const along = polar(1, corner.degrees)
    const share = length / (inner.x * along.x + inner.y * along.y)

    expectPoints(cornersAtOrigin(walls, 'thick'), [inner, outer])
    expectPoints(cornersAtOrigin(walls, 'thin'), [
      outer,
      { x: inner.x * share, y: inner.y * share },
    ])
  })
})

describe('a sharp corner of a thick and a thin wall with a third wall there', () => {
  it('ends the thin wall on the near face where a third wall leaves the corner', () => {
    const corner = { thick: 450, thin: 114, degrees: 30 }
    const third = createWall(ORIGIN, polar(LEG_MM, 200), { id: 'third', thickness: 114 })

    expectThinWallOnNearFace([...cornerOf(corner), third], corner)
  })

  it('ends the thin wall on the near face where a short wall is buried in the thick one', () => {
    const corner = { thick: 450, thin: 114, degrees: 30 }
    const buried = createWall(ORIGIN, polar(50, 10), { id: 'buried', thickness: 114 })

    expectThinWallOnNearFace([...cornerOf(corner), buried], corner)
  })
})
