import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { worldToPlan } from '../../core'

import { wallOutsideApertures } from './wall-aperture-union'
import {
  buildCutWindowWall,
  buildCutWindowWalls,
  LOW_HEAD,
  SILL,
  VOID_LEFT,
  VOID_RIGHT,
  type CutWindowWallCase,
} from './wall-opening-top-cut-test-support'
import {
  AHEAD,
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
  turnedBy,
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

const PLACEMENTS = [
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
]

describe.each(PLACEMENTS)('a wall with a window $where under a cut', ({ placement }) => {
  const trianglesOf = (wall: CutWindowWallCase): DrawnTriangle[] =>
    drawnTriangles(buildCutWindowWall(wall, placement), placement)

  const expectEaveCap = (triangles: DrawnTriangle[], open = 0): void => {
    expectCap(besideTheReveals(triangles), GROUND_AREA - open, (corner, middle) =>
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

  it('opens the top where a void passes it and lines the void up to the top', () => {
    const head = 2585
    /** How far the void is open at the top, from the outer face up to the line where the head meets it. */
    const openAcross = 2 * (head - LOW)
    const closedAcross = THICKNESS - openAcross

    const triangles = trianglesOf({ sill: SILL, head, topCut: UNDER_AN_EAVE })

    expectEaveCap(triangles, VOID_WIDTH * openAcross)
    const outer = upright(triangles, EXTERIOR, HALF_THICKNESS)
    expectFace(outer, WALL_LENGTH * LOW - VOID_WIDTH * (LOW - SILL), 'right')
    const inner = upright(triangles, INTERIOR, HALF_THICKNESS)
    expectFace(inner, WALL_FACE_AREA - VOID_WIDTH * (head - SILL), 'left')
    const jamb = THICKNESS * (head - SILL) - (openAcross * (head - LOW)) / 2
    expectArea(revealsOf(triangles), VOID_WIDTH * (THICKNESS + closedAcross) + 2 * jamb)
    expect(openEdges(triangles)).toEqual([])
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
    const closed = GROUND_AREA - (crossing - VOID_LEFT) * THICKNESS
    expectCap(besideTheReveals(triangles), closed, (point) => top(point.x))
    expectFace(upright(triangles, EXTERIOR, HALF_THICKNESS), face, 'right')
    expectFace(upright(triangles, INTERIOR, HALF_THICKNESS), face, 'left')
    const jambs = top(VOID_LEFT) - SILL + (head - SILL)
    const lined = VOID_WIDTH + jambs + (VOID_RIGHT - crossing)
    expectArea(revealsOf(triangles), lined * THICKNESS)
    expect(openEdges(triangles)).toEqual([])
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

/** Here the far end of the panel in the first mesh, at the split, rounds past its frame. */
const PAST_THE_FRAME = turnedBy(11.0565, { x: -1933.45, y: -1921.05 })
/** Here the start of the panel in the second mesh, at the split, rounds off its frame. */
const BEFORE_THE_FRAME = turnedBy(0.06, { x: -1933.45, y: -1921.05 })

describe.each([
  ...PLACEMENTS,
  { where: 'turned until an end rounds past its frame', placement: PAST_THE_FRAME },
  { where: 'turned until a start rounds off its frame', placement: BEFORE_THE_FRAME },
])('a wall split under a window $where', ({ placement }) => {
  it.each([
    { shape: 'square', type: 'double-hung-window', center: SPLIT_X, headAtSplit: LOW_HEAD },
    // The chord of the flattened arc 300 mm from its middle.
    { shape: 'round', type: 'round-top-window', center: 1700, headAtSplit: 1983.13 },
  ])(
    'leaves a $shape head open in the end faces where the wall changes stretch ownership',
    ({ type, center, headAtSplit }) => {
      const roof = (across: number): number => 2570 + across / 2
      const corner = (x: number, y: number) => at(x, y, roof(y))
      const topCut = [
        [
          corner(-REACH, OUTER),
          corner(WALL_LENGTH + REACH, OUTER),
          corner(WALL_LENGTH + REACH, INNER),
          corner(-REACH, INNER),
        ],
      ]
      const window = { type, center, sill: SILL, head: LOW_HEAD }
      const wall = { ...window, topCut, coveredPastTheSplit: ['w2'] }

      const meshes = buildCutWindowWalls(wall, placement).map((mesh) =>
        drawnTriangles(mesh, placement),
      )

      const [first, second] = meshes as [DrawnTriangle[], DrawnTriangle[]]
      const fullEnd = (roof(0) - UNDER_THE_ROOF) * THICKNESS
      expectWallSurface(upright(first, BACK, 0), fullEnd)
      expectWallSurface(upright(second, AHEAD, WALL_LENGTH), fullEnd)
      expect(meshes.map(openEdges)).toEqual([[], []])
      const endHeight = roof(0) - UNDER_THE_ROOF - (headAtSplit - SILL)
      for (const end of [upright(first, AHEAD, SPLIT_X), upright(second, BACK, -SPLIT_X)]) {
        const acrossTheVoid = end.filter(
          ({ corners }) =>
            corners.some(({ y }) => y > SILL + 0.01) &&
            corners.some(({ y }) => y < headAtSplit - 0.01),
        )
        expect(acrossTheVoid).toEqual([])
        expectWallSurface(end, endHeight * THICKNESS)
        for (const side of [OUTER, INNER]) {
          const along = end
            .flatMap(({ corners }) => corners)
            .filter((point) => Math.abs(worldToPlan(point).y - side) < 0.01)
          const highest = Math.max(...along.map(({ y }) => y))
          expect(highest).toBeCloseTo(roof(side) - UNDER_THE_ROOF, 2)
        }
      }
    },
  )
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
