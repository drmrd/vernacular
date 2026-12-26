import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { planToWorld } from '../../core'
import { readPositions } from '../testing'

import { wallOutsideApertures } from './wall-aperture-union'
import { buildCutWindowWall, type CutWindowWallCase } from './wall-opening-top-cut-test-support'
import {
  ALONG_X,
  AT_A_SLANT,
  at,
  BACK,
  drawnTriangles,
  EXTERIOR,
  expectArea,
  expectCap,
  expectFace,
  expectWallSurface,
  INNER,
  INTERIOR,
  openEdges,
  OUTER,
  REACH,
  UNDER_THE_ROOF,
  upright,
  type DrawnTriangle,
} from './wall-top-cut-test-support'
import {
  HALF_THICKNESS,
  HEIGHT,
  SPLIT_X,
  THICKNESS,
  VOID_WIDTH,
  WALL_FACE_AREA,
  WALL_LENGTH,
} from './wall-test-support'

const SILL = 900
/** A head that lies under every cut of these walls. */
const LOW_HEAD = 2100
const VOID_LEFT = 1550
const VOID_RIGHT = 2450
const GROUND_AREA = WALL_LENGTH * THICKNESS

/** The height of a plane that passes through the flat top at 0 and rises 1 in 2. */
const eave = (across: number): number => HEIGHT + across / 2
const LOW = eave(OUTER) - UNDER_THE_ROOF

/** A cut across the outer half of the wall, past both ends. */
const UNDER_AN_EAVE = [
  [
    at(-REACH, OUTER, eave(OUTER)),
    at(WALL_LENGTH + REACH, OUTER, eave(OUTER)),
    at(WALL_LENGTH + REACH, 0, HEIGHT),
    at(-REACH, 0, HEIGHT),
  ],
]

/** A flat cut across the wall from before its start up to `edge`. */
const flatCutUpTo = (edge: number, roof: number) => [
  [at(-REACH, OUTER, roof), at(edge, OUTER, roof), at(edge, INNER, roof), at(-REACH, INNER, roof)],
]

const revealsOf = (triangles: DrawnTriangle[]): DrawnTriangle[] =>
  triangles.filter((triangle) => triangle.role === 'reveal')

/** All but the reveals, whose sill looks up like a cap. */
const besideTheReveals = (triangles: DrawnTriangle[]): DrawnTriangle[] =>
  triangles.filter((triangle) => triangle.role !== 'reveal')

describe.each([
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
])('a wall with a window $where under a cut', ({ placement }) => {
  const trianglesOf = (wall: CutWindowWallCase): DrawnTriangle[] =>
    drawnTriangles(buildCutWindowWall(wall, placement), placement)

  const expectEaveCap = (triangles: DrawnTriangle[]): void => {
    expectCap(besideTheReveals(triangles), GROUND_AREA, (corner, middle) =>
      middle.y < 0 ? eave(corner.y) - UNDER_THE_ROOF : HEIGHT,
    )
  }

  it('ends each long face of a mitered wall at its own top line', () => {
    const turnsTo = { x: WALL_LENGTH, y: WALL_LENGTH }

    const triangles = trianglesOf({ sill: SILL, head: LOW_HEAD, turnsTo, topCut: UNDER_AN_EAVE })

    const hole = VOID_WIDTH * (LOW_HEAD - SILL)
    expectEaveCap(triangles)
    const outer = upright(triangles, EXTERIOR, HALF_THICKNESS)
    expectFace(outer, (WALL_LENGTH + HALF_THICKNESS) * LOW - hole, 'right')
    const inner = upright(triangles, INTERIOR, HALF_THICKNESS)
    expectFace(inner, (WALL_LENGTH - HALF_THICKNESS) * HEIGHT - hole, 'left')
    expectArea(revealsOf(triangles), 2 * (VOID_WIDTH + LOW_HEAD - SILL) * THICKNESS)
    expect(openEdges(triangles)).toEqual([])
  })

  it('clips a void on the face whose top line it passes and lines it up to that line', () => {
    const head = 2585

    const triangles = trianglesOf({ sill: SILL, head, topCut: UNDER_AN_EAVE })

    expectEaveCap(triangles)
    const outer = upright(triangles, EXTERIOR, HALF_THICKNESS)
    expectFace(outer, WALL_LENGTH * LOW - VOID_WIDTH * (LOW - SILL), 'right')
    const inner = upright(triangles, INTERIOR, HALF_THICKNESS)
    expectFace(inner, WALL_FACE_AREA - VOID_WIDTH * (head - SILL), 'left')
    const reveals = revealsOf(triangles)
    expectArea(reveals, (VOID_WIDTH + 2 * (LOW - SILL)) * THICKNESS)
    const heights = reveals.flatMap(({ corners }) => corners.map((corner) => corner.y))
    expect(Math.max(...heights)).toBeCloseTo(LOW, 2)
  })

  it('follows a sloped top line that crosses the head of a void', () => {
    const head = 2200
    const roof = (x: number): number => 2000 + x / 10
    const top = (x: number): number => roof(x) - UNDER_THE_ROOF
    const crossing = (head - top(0)) * 10
    const corner = (x: number, y: number) => at(x, y, roof(x))
    const topCut = [
      [
        corner(-REACH, OUTER),
        corner(WALL_LENGTH + REACH, OUTER),
        corner(WALL_LENGTH + REACH, INNER),
        corner(-REACH, INNER),
      ],
    ]

    const triangles = trianglesOf({ sill: SILL, head, topCut })

    const underTheLine = ((crossing - VOID_LEFT) * (top(VOID_LEFT) + head - 2 * SILL)) / 2
    const hole = underTheLine + (VOID_RIGHT - crossing) * (head - SILL)
    const face = (WALL_LENGTH * (top(0) + top(WALL_LENGTH))) / 2 - hole
    expectCap(besideTheReveals(triangles), GROUND_AREA, (point) => top(point.x))
    expectFace(upright(triangles, EXTERIOR, HALF_THICKNESS), face, 'right')
    expectFace(upright(triangles, INTERIOR, HALF_THICKNESS), face, 'left')
    const jambs = top(VOID_LEFT) - SILL + (head - SILL)
    const lined = VOID_WIDTH + jambs + (VOID_RIGHT - crossing)
    expectArea(revealsOf(triangles), lined * THICKNESS)
  })

  it('steps up beside a window where the cut ends partway along the wall', () => {
    const edge = 1000
    const roof = 2300
    const low = roof - UNDER_THE_ROOF
    const topCut = flatCutUpTo(edge, roof)

    const triangles = trianglesOf({ sill: SILL, head: LOW_HEAD, topCut })

    expectCap(besideTheReveals(triangles), GROUND_AREA, (_, middle) =>
      middle.x < edge ? low : HEIGHT,
    )
    const long = edge * low + (WALL_LENGTH - edge) * HEIGHT - VOID_WIDTH * (LOW_HEAD - SILL)
    expectFace(upright(triangles, EXTERIOR, HALF_THICKNESS), long, 'right')
    expectFace(upright(triangles, INTERIOR, HALF_THICKNESS), long, 'left')
    expectWallSurface(upright(triangles, BACK, -edge), THICKNESS * (HEIGHT - low))
    expect(openEdges(triangles)).toEqual([])
  })

  it('closes the wall where the end of a cut runs through a window', () => {
    const roof = 2300
    const topCut = flatCutUpTo(SPLIT_X, roof)

    const triangles = trianglesOf({ sill: SILL, head: LOW_HEAD, topCut })

    const hole = VOID_WIDTH * (LOW_HEAD - SILL)
    const long = SPLIT_X * (roof - UNDER_THE_ROOF) + (WALL_LENGTH - SPLIT_X) * HEIGHT - hole
    expectFace(upright(triangles, EXTERIOR, HALF_THICKNESS), long, 'right')
    expectFace(upright(triangles, INTERIOR, HALF_THICKNESS), long, 'left')
    expectArea(revealsOf(triangles), 2 * (VOID_WIDTH + LOW_HEAD - SILL) * THICKNESS)
    expect(openEdges(triangles)).toEqual([])
  })

  it('lines the head and jambs of a door and not its threshold', () => {
    const door = { type: 'single-swing-door', sill: 0, head: 2000 }

    const triangles = trianglesOf({ ...door, topCut: UNDER_AN_EAVE })

    const reveals = revealsOf(triangles)
    expectArea(reveals, (2 * door.head + VOID_WIDTH) * THICKNESS)
    const onTheFloor = reveals.filter(({ corners }) =>
      corners.every((corner) => Math.abs(corner.y) < 0.01),
    )
    expect(onTheFloor).toEqual([])
  })

  it('closes the wall around a round head that passes under the cut', () => {
    const opening = { type: 'round-top-window', sill: SILL, head: LOW_HEAD }

    const triangles = trianglesOf({ ...opening, topCut: UNDER_AN_EAVE })

    const spring = LOW_HEAD - VOID_WIDTH / 2
    const heights = revealsOf(triangles).flatMap(({ corners }) => corners.map(({ y }) => y))
    expect(heights.some((y) => y > spring + 1 && y < LOW_HEAD - 1)).toBe(true)
    expect(openEdges(triangles)).toEqual([])
  })
})

/**
 * Each corner of the uncut wall by its column (the ends a and b, the sides of the window j and k),
 * its side (+ interior, - exterior), and its level (floor, sill, head, top).
 */
const SIDES = [
  ['+', INNER],
  ['-', OUTER],
] as const
const LEVELS = [
  ['0', 0],
  ['s', SILL],
  ['h', LOW_HEAD],
  ['t', HEIGHT],
] as const
const CORNER_NAMES = new Map<string, string>()
for (const [column, x] of Object.entries({ a: 0, j: VOID_LEFT, k: VOID_RIGHT, b: WALL_LENGTH })) {
  for (const [side, y] of SIDES) {
    for (const [level, height] of LEVELS) {
      const world = planToWorld({ x, y }, height)
      CORNER_NAMES.set(`${world.x} ${world.y} ${world.z}`, `${column}${side}${level}`)
    }
  }
}

/** The triangles of the window wall as they are drawn without a cut, in their group order. */
const UNCUT_WINDOW_WALL = [
  'j+h j+s a+0 a+0 j+s k+s j+h a+0 a+t b+0 a+0 k+s j+h a+t b+t b+0 k+s k+h k+h j+h b+t b+t b+0 k+h',
  'a-0 j-s j-h k-s j-s a-0 a-t a-0 j-h k-s a-0 b-0 b-t a-t j-h k-h k-s b-0 b-t j-h k-h k-h b-0 b-t',
  'b+t a+t a-t b+t a-t b-t',
  'a+0 b+0 b-0 a+0 b-0 a-0',
  'a+t a+0 a-0 a+t a-0 a-t',
  'b+0 b+t b-t b+0 b-t b-0',
  'j+s j+h j-h j+s j-h j-s j+h k+h k-h j+h k-h j-h',
  'k+h k+s k-s k+h k-s k-h k+s j+s j-s k+s j-s k-s',
]

describe('a wall with a window that no cut reaches', () => {
  const plain = { sill: SILL, head: LOW_HEAD }

  it('draws a wall without a cut vertex for vertex as before', () => {
    const vertices = readPositions(buildCutWindowWall(plain).geometry).map(
      ({ x, y, z }) => CORNER_NAMES.get(`${x} ${y} ${z}`) ?? `${x} ${y} ${z}`,
    )

    expect(vertices.join(' ')).toBe(UNCUT_WINDOW_WALL.join(' '))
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

    const cut = buildCutWindowWall({ ...plain, topCut })

    const uncut = buildCutWindowWall(plain)
    expect(readPositions(cut.geometry)).toEqual(readPositions(uncut.geometry))
  })
})

describe('the wall outside its apertures under a sloped outline', () => {
  it('clips an aperture that reaches above the outline and ends its sides there', () => {
    const point = (x: number, y: number) => new THREE.Vector2(x, y)
    const outline = [point(0, 0), point(4000, 0), point(4000, 2400), point(0, 2000)]
    const hole = [point(1550, 900), point(1550, 2500), point(2450, 2500), point(2450, 900)]

    const { points, triangles, reveals } = wallOutsideApertures(outline, [hole])

    const area = triangles.reduce((sum, [a, b, c]) => {
      const corners = new THREE.Triangle(
        ...([a, b, c].map((index) => new THREE.Vector3(points[index!]!.x, points[index!]!.y)) as [
          THREE.Vector3,
          THREE.Vector3,
          THREE.Vector3,
        ]),
      )
      return sum + corners.getArea()
    }, 0)
    expect(area).toBeCloseTo((4000 * (2000 + 2400)) / 2 - 900 * (2200 - 900), 0)
    const sides = reveals.map(([from, to]) => [from.x, from.y, to.x, to.y].join(' '))
    expect(sides).toContain('1550 900 1550 2155')
    expect(sides).toContain('2450 2245 2450 900')
  })
})
