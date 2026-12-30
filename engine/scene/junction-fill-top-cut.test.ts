import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { planToWorld, type PlanarGraph, type Point, type RoofPoint } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { readPositions } from '../testing'

import { buildWalls } from './wall-builder'
import { meshesOf, HEIGHT, SPLIT_X, THICKNESS, WALL_LENGTH } from './wall-test-support'
import {
  ALONG_X,
  alongX,
  AT_A_SLANT,
  at,
  drawnTriangles,
  expectArea,
  expectCap,
  INNER,
  openEdges,
  OUTER,
  placedWall,
  REACH,
  UNDER_THE_ROOF,
  type DrawnTriangle,
  type Placement,
} from './wall-top-cut-test-support'

const STEM_LENGTH = 2000
const STEM = { start: { x: SPLIT_X, y: 0 }, end: { x: SPLIT_X, y: STEM_LENGTH } }

/** The ground of the fill, between the wall through the junction and the stem on its inner side. */
const FILL_CORNERS: Point[] = [
  { x: SPLIT_X + OUTER, y: INNER },
  { x: SPLIT_X + INNER, y: INNER },
  { x: SPLIT_X, y: OUTER },
]
const FILL_AREA = (THICKNESS * THICKNESS) / 2

interface Cuts {
  through?: RoofPoint[][]
  stem?: RoofPoint[][]
}

/** The fill where a stem, the wall `w2`, meets the middle of the wall `w1`. */
function teeFill({ through, stem }: Cuts, placement: Placement = ALONG_X): THREE.Mesh {
  const points = [{ x: 0, y: 0 }, STEM.start, { x: WALL_LENGTH, y: 0 }, STEM.end]
  const graph: PlanarGraph = {
    vertices: points.map((point) => placement.toPlan(point)),
    edges: [
      { a: 0, b: 1, wallId: 'w1' },
      { a: 1, b: 2, wallId: 'w1' },
      { a: 1, b: 3, wallId: 'w2' },
    ],
  }
  const throughRun = { ...alongX(0, WALL_LENGTH), ...(through && { topCut: through }) }
  const stemRun = { ...STEM, ...(stem && { topCut: stem }) }
  const walls = [
    placedWall(throughRun, placement),
    { ...placedWall(stemRun, placement), id: 'wall:w2' },
  ]
  const materials = new NeutralMaterialProvider()
  const group = buildWalls({ graph, walls, openingsByWall: new Map(), materials })
  return meshesOf(group).find((mesh) => mesh.userData.junctionKey !== undefined)!
}

/** A flat cut over the rectangle from one corner of the plan to the other. */
function flatCut(from: Point, to: Point, roof: number): RoofPoint[][] {
  return [
    [
      at(from.x, from.y, roof),
      at(to.x, from.y, roof),
      at(to.x, to.y, roof),
      at(from.x, to.y, roof),
    ],
  ]
}

/** A flat cut across the wall through the junction, from before its start up to `edge`. */
const throughCutUpTo = (edge: number, roof: number): RoofPoint[][] =>
  flatCut({ x: -REACH, y: OUTER }, { x: edge, y: INNER }, roof)

const sidesOf = (triangles: DrawnTriangle[]): DrawnTriangle[] =>
  triangles.filter((triangle) => triangle.role === 'junction')

describe.each([
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
])('a junction fill $where under the cuts of its walls', ({ placement }) => {
  const trianglesOf = (cuts: Cuts): DrawnTriangle[] =>
    drawnTriangles(teeFill(cuts, placement), placement)

  it('lowers its top under the plane that cuts its walls', () => {
    const eave = (across: number): number => HEIGHT + across / 2
    const plane = [
      [
        at(-REACH, OUTER, eave(OUTER)),
        at(WALL_LENGTH + REACH, OUTER, eave(OUTER)),
        at(WALL_LENGTH + REACH, 0, HEIGHT),
        at(-REACH, 0, HEIGHT),
      ],
    ]

    const mesh = teeFill({ through: plane, stem: plane }, placement)

    const triangles = drawnTriangles(mesh, placement)
    expectCap(triangles, FILL_AREA, (corner, middle) =>
      corner.y < -0.01 || middle.y < 0 ? eave(corner.y) - UNDER_THE_ROOF : HEIGHT,
    )
    expect(openEdges(triangles)).toEqual([])
    expect(mesh.userData.junctionKey).toBe('0:1:2')
    expect(mesh.userData.entityId).toBeUndefined()
  })

  it('takes the cut of a wall that is not the first of those that meet there', () => {
    const roof = 2300
    const low = roof - UNDER_THE_ROOF
    const stem = flatCut(
      { x: SPLIT_X - REACH, y: -REACH },
      { x: SPLIT_X + REACH, y: STEM_LENGTH + REACH },
      roof,
    )

    const triangles = trianglesOf({ stem })

    expectCap(triangles, FILL_AREA, () => low)
    const slanted = Math.hypot(INNER, THICKNESS)
    expectArea(sidesOf(triangles), (THICKNESS + 2 * slanted) * low)
    expect(openEdges(triangles)).toEqual([])
  })

  it('follows the cuts of all its walls, the lower one where two of them overlap', () => {
    const throughRoof = 2300
    const stemRoof = 2400
    const through = throughCutUpTo(SPLIT_X, throughRoof)
    const stem = flatCut(
      { x: SPLIT_X - REACH, y: 0 },
      { x: SPLIT_X + REACH, y: STEM_LENGTH + REACH },
      stemRoof,
    )

    const triangles = trianglesOf({ through, stem })

    expectCap(triangles, FILL_AREA, (_, middle) => {
      if (middle.x < SPLIT_X) return throughRoof - UNDER_THE_ROOF
      return middle.y > 0 ? stemRoof - UNDER_THE_ROOF : HEIGHT
    })
    expect(openEdges(triangles)).toEqual([])
  })
})

/** Each corner of the uncut fill, by its place in `FILL_CORNERS` and its level (0 floor, 1 top). */
const CORNER_NAMES = new Map<string, string>()
const keyOf = ({ x, y, z }: { x: number; y: number; z: number }): string =>
  [x, y, z].map((value) => value.toFixed(3)).join(' ')
for (const [corner, point] of FILL_CORNERS.entries()) {
  for (const [level, height] of [0, HEIGHT].entries()) {
    CORNER_NAMES.set(keyOf(planToWorld(point, height)), `${corner}@${level}`)
  }
}

/** The triangles of the fill as they are drawn without a cut: the top, the base, then the sides. */
const UNCUT_FILL = [
  '0@1 2@1 1@1',
  '1@0 2@0 0@0',
  '1@0 0@0 0@1 1@0 0@1 1@1',
  '0@0 2@0 2@1 0@0 2@1 0@1',
  '2@0 1@0 1@1 2@0 1@1 2@1',
]

describe('a junction fill that no cut reaches', () => {
  it('draws the same prism as before, vertex for vertex, when no wall is cut', () => {
    const mesh = teeFill({})

    const vertices = readPositions(mesh.geometry).map(
      (vertex) => CORNER_NAMES.get(keyOf(vertex)) ?? keyOf(vertex),
    )

    expect(vertices.join(' ')).toBe(UNCUT_FILL.join(' '))
    const triangles = drawnTriangles(mesh)
    expectCap(triangles, FILL_AREA, () => HEIGHT)
    expect(openEdges(triangles)).toEqual([])
  })

  it('draws the same vertices when the cut of a wall ends short of the fill', () => {
    const short = SPLIT_X - THICKNESS

    const mesh = teeFill({ through: throughCutUpTo(short, 2300) })

    expect(readPositions(mesh.geometry)).toEqual(readPositions(teeFill({}).geometry))
  })
})
