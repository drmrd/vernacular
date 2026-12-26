import { describe, expect, it } from 'vitest'

import { planToWorld, type Point, type RoofPoint, type WallFootprint } from '../../core'
import { readPositions } from '../testing'

import {
  ALONG_X,
  AT_A_SLANT,
  buildCutWall,
  drawnTriangles,
  expectArea,
  expectCap,
  openEdges,
  upright,
  type DrawnTriangle,
} from './wall-top-cut-test-support'
import { HALF_THICKNESS, HEIGHT, THICKNESS, WALL_LENGTH } from './wall-test-support'

/** The gap that a cut top keeps under the roof. */
const UNDER_THE_ROOF = 0.1
const OUTER = -HALF_THICKNESS
const INNER = HALF_THICKNESS
/** How far the cut of a wall can reach past an end: the longest miter. */
const REACH = 4 * HALF_THICKNESS

const EXTERIOR = { x: 0, y: -1 }
const INTERIOR = { x: 0, y: 1 }
const BACK = { x: -1, y: 0 }
const AHEAD = { x: 1, y: 0 }

const at = (x: number, y: number, height: number): RoofPoint => ({ x, y, height })

/** The height of a plane that passes through the flat top at 0 and rises 1 in 2. */
const eave = (across: number): number => HEIGHT + across / 2

function square(from: number, to: number): WallFootprint {
  return {
    aPlus: { x: from, y: INNER },
    aMinus: { x: from, y: OUTER },
    bPlus: { x: to, y: INNER },
    bMinus: { x: to, y: OUTER },
  }
}

function alongX(from: number, to: number): { start: Point; end: Point } {
  return { start: { x: from, y: 0 }, end: { x: to, y: 0 } }
}

function expectFace(face: DrawnTriangle[], area: number, side: 'left' | 'right'): void {
  expectArea(face, area)
  const role = side === 'left' ? 'interiorFace' : 'exteriorFace'
  expect(new Set(face.map((triangle) => triangle.role))).toEqual(new Set([role]))
  expect(new Set(face.map((triangle) => triangle.side))).toEqual(new Set([side]))
}

/** For a face across the wall, which draws either of the two roles of the long faces. */
function expectWallSurface(face: DrawnTriangle[], area: number): void {
  expectArea(face, area)
  for (const { role, side } of face) {
    expect(['interiorFace', 'exteriorFace']).toContain(role)
    expect(side).toBeUndefined()
  }
}

describe.each([
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
])('a wall prism $where under a cut', ({ placement }) => {
  const trianglesOf = (wall: Parameters<typeof buildCutWall>[0]): DrawnTriangle[] =>
    drawnTriangles(buildCutWall(wall, placement), placement)

  it('lowers the top and outer face under a plane across the outer half of a mitered wall', () => {
    const outerLength = WALL_LENGTH + THICKNESS
    const innerLength = WALL_LENGTH - THICKNESS
    const low = eave(OUTER)
    const triangles = trianglesOf({
      ...alongX(0, WALL_LENGTH),
      footprint: {
        aPlus: { x: HALF_THICKNESS, y: INNER },
        aMinus: { x: -HALF_THICKNESS, y: OUTER },
        bPlus: { x: WALL_LENGTH - HALF_THICKNESS, y: INNER },
        bMinus: { x: WALL_LENGTH + HALF_THICKNESS, y: OUTER },
      },
      topCut: [
        [
          at(-REACH, OUTER, low),
          at(WALL_LENGTH + REACH, OUTER, low),
          at(WALL_LENGTH + REACH, 0, HEIGHT),
          at(-REACH, 0, HEIGHT),
        ],
      ],
    })

    expectCap(triangles, WALL_LENGTH * THICKNESS, (corner, middle) =>
      middle.y < 0 ? eave(corner.y) - UNDER_THE_ROOF : HEIGHT,
    )
    const outer = upright(triangles, EXTERIOR, HALF_THICKNESS)
    expectFace(outer, outerLength * (low - UNDER_THE_ROOF), 'right')
    expectFace(upright(triangles, INTERIOR, HALF_THICKNESS), innerLength * HEIGHT, 'left')
    expect(openEdges(triangles)).toEqual([])
  })

  it('follows both planes of a hip over its top, long faces, and end faces', () => {
    const start = -HALF_THICKNESS
    const west = -300
    const low = eave(OUTER) - UNDER_THE_ROOF
    const atTheCorner = eave(0) - UNDER_THE_ROOF
    const triangles = trianglesOf({
      ...alongX(start, WALL_LENGTH),
      footprint: square(start, WALL_LENGTH),
      topCut: [
        [
          at(start, OUTER, eave(OUTER)),
          at(WALL_LENGTH + REACH, OUTER, eave(OUTER)),
          at(WALL_LENGTH + REACH, 0, HEIGHT),
          at(0, 0, HEIGHT),
        ],
        [
          at(west, OUTER, eave(west)),
          at(start, OUTER, eave(start)),
          at(0, 0, HEIGHT),
          at(0, INNER, HEIGHT),
          at(west, INNER, eave(west)),
        ],
      ],
    })

    expectCap(triangles, (WALL_LENGTH - start) * THICKNESS, (corner, middle) => {
      if (middle.x > 0 && middle.y > 0) return HEIGHT
      return eave(middle.y < middle.x ? corner.y : corner.x) - UNDER_THE_ROOF
    })
    expectFace(upright(triangles, EXTERIOR, HALF_THICKNESS), (WALL_LENGTH - start) * low, 'right')
    const sloped = (HALF_THICKNESS * (low + atTheCorner)) / 2
    const inner = upright(triangles, INTERIOR, HALF_THICKNESS)
    expectFace(inner, sloped + WALL_LENGTH * HEIGHT, 'left')
    expectWallSurface(upright(triangles, BACK, -start), THICKNESS * low)
    const farEnd = sloped + HALF_THICKNESS * HEIGHT
    expectWallSurface(upright(triangles, AHEAD, WALL_LENGTH), farEnd)
    expect(openEdges(triangles)).toEqual([])
  })

  it('steps up with a wall surface where the cut ends partway along the wall', () => {
    const edge = 1500
    const roof = 2300
    const low = roof - UNDER_THE_ROOF
    const triangles = trianglesOf({
      ...alongX(0, WALL_LENGTH),
      footprint: square(0, WALL_LENGTH),
      topCut: [
        [
          at(-REACH, OUTER, roof),
          at(edge, OUTER, roof),
          at(edge, INNER, roof),
          at(-REACH, INNER, roof),
        ],
      ],
    })

    expectCap(triangles, WALL_LENGTH * THICKNESS, (_, middle) => (middle.x < edge ? low : HEIGHT))
    const long = edge * low + (WALL_LENGTH - edge) * HEIGHT
    expectFace(upright(triangles, EXTERIOR, HALF_THICKNESS), long, 'right')
    expectFace(upright(triangles, INTERIOR, HALF_THICKNESS), long, 'left')
    expectWallSurface(upright(triangles, BACK, -edge), THICKNESS * (HEIGHT - low))
    expect(openEdges(triangles)).toEqual([])
  })

  it('steps along the wall where the cut takes only the outer half', () => {
    const roof = 2300
    const low = roof - UNDER_THE_ROOF
    const triangles = trianglesOf({
      ...alongX(0, WALL_LENGTH),
      footprint: square(0, WALL_LENGTH),
      topCut: [
        [
          at(-REACH, OUTER, roof),
          at(WALL_LENGTH + REACH, OUTER, roof),
          at(WALL_LENGTH + REACH, 0, roof),
          at(-REACH, 0, roof),
        ],
      ],
    })

    expectCap(triangles, WALL_LENGTH * THICKNESS, (_, middle) => (middle.y < 0 ? low : HEIGHT))
    expectFace(upright(triangles, EXTERIOR, HALF_THICKNESS), WALL_LENGTH * low, 'right')
    expectFace(upright(triangles, INTERIOR, HALF_THICKNESS), WALL_LENGTH * HEIGHT, 'left')
    expectWallSurface(upright(triangles, EXTERIOR, 0), WALL_LENGTH * (HEIGHT - low))
    expect(openEdges(triangles)).toEqual([])
  })
})

describe('a wall prism under cuts of several heights', () => {
  it.each([
    { cutEnd: 'start', alongWall: (x: number) => x },
    { cutEnd: 'far end', alongWall: (x: number) => WALL_LENGTH - x },
  ])(
    'closes the outer face where three heights of the top meet on it, cut at the $cutEnd',
    ({ alongWall }) => {
      const meeting = 1500
      const wedge = 300
      const [low, middle] = [2000, 2200]
      const corner = (x: number, y: number, height: number): ReturnType<typeof at> =>
        at(alongWall(x), y, height)
      const triangles = drawnTriangles(
        buildCutWall({
          ...alongX(0, WALL_LENGTH),
          footprint: square(0, WALL_LENGTH),
          topCut: [
            [
              corner(meeting, OUTER, middle),
              corner(meeting + wedge, INNER, middle),
              corner(meeting, INNER, middle),
            ],
            [
              corner(-REACH, OUTER, low),
              corner(meeting, OUTER, low),
              corner(meeting, INNER, low),
              corner(-REACH, INNER, low),
            ],
          ],
        }),
      )

      const cutLength = meeting * (low - UNDER_THE_ROOF)
      const outer = cutLength + (WALL_LENGTH - meeting) * HEIGHT
      const overWedge = wedge * (middle - UNDER_THE_ROOF)
      const inner = cutLength + overWedge + (WALL_LENGTH - meeting - wedge) * HEIGHT
      expectFace(upright(triangles, EXTERIOR, HALF_THICKNESS), outer, 'right')
      expectFace(upright(triangles, INTERIOR, HALF_THICKNESS), inner, 'left')
      expect(openEdges(triangles)).toEqual([])
    },
  )
})

/**
 * Each corner of the uncut box by the end of the wall (a, b), its side (+ interior, - exterior), and
 * its level (0 floor, 1 top).
 */
const SIDES = [
  ['+', INNER],
  ['-', OUTER],
] as const
const CORNER_NAMES = new Map<string, string>()
for (const [end, x] of Object.entries({ a: 0, b: WALL_LENGTH })) {
  for (const [side, y] of SIDES) {
    for (const [level, height] of Object.entries([0, HEIGHT])) {
      const world = planToWorld({ x, y }, height)
      CORNER_NAMES.set(`${world.x} ${world.y} ${world.z}`, `${end}${side}${level}`)
    }
  }
}

/** The triangles of the box as they are drawn without a cut: the sections in their group order. */
const UNCUT_BOX = [
  'a+0 a-0 a-1 a+0 a-1 a+1',
  'b-0 b+0 b+1 b-0 b+1 b-1',
  'a-1 b-1 b+1 a-1 b+1 a+1',
  'a+0 b+0 b-0 a+0 b-0 a-0',
  'b+0 a+0 a+1 b+0 a+1 b+1',
  'a-0 b-0 b-1 a-0 b-1 a-1',
]

describe('a wall prism that no cut reaches', () => {
  const plain = { ...alongX(0, WALL_LENGTH), footprint: square(0, WALL_LENGTH) }

  it('draws a wall without a cut as a closed box, vertex for vertex as before', () => {
    const mesh = buildCutWall(plain)

    const vertices = readPositions(mesh.geometry).map(
      ({ x, y, z }) => CORNER_NAMES.get(`${x} ${y} ${z}`) ?? `${x} ${y} ${z}`,
    )

    expect(vertices.join(' ')).toBe(UNCUT_BOX.join(' '))
    expect(openEdges(drawnTriangles(mesh))).toEqual([])
  })

  it('draws the same vertices when the cut lies only past the end of its footprint', () => {
    const past = WALL_LENGTH + HALF_THICKNESS
    const roof = 2000
    const topCut = [
      [
        at(past, OUTER, roof),
        at(WALL_LENGTH + REACH, OUTER, roof),
        at(WALL_LENGTH + REACH, INNER, roof),
        at(past, INNER, roof),
      ],
    ]

    const cut = buildCutWall({ ...plain, topCut })

    expect(readPositions(cut.geometry)).toEqual(readPositions(buildCutWall(plain).geometry))
  })
})
