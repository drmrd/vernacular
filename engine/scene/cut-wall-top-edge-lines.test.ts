import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, wallHeight, type PlanarGraph, type RoofPoint } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { edgeOverlayLines, type OverlayLine } from './edge-overlay-lines-test-support'
import { buildWalls } from './wall-builder'
import { addHeadBands } from './wall-head-band'
import { buildCutWindowWall, SILL } from './wall-opening-top-cut-test-support'
import { HEIGHT, meshesOf, SPLIT_X, WALL_LENGTH } from './wall-test-support'
import {
  ALONG_X,
  alongX,
  AT_A_SLANT,
  at,
  buildCutWall,
  INNER,
  OUTER,
  placedWall,
  REACH,
  square,
  turnedBy,
  UNDER_THE_ROOF,
  type Placement,
} from './wall-top-cut-test-support'

/** Mesh corners are 32-bit numbers, so places are compared to a hundredth of a millimeter. */
const NEAR_MM = 0.01

/** So far out that the rounding of a thin upright face to 32 bits turns the normals of its triangles. */
const FAR_FROM_THE_ORIGIN = turnedBy(Math.PI / 12, { x: 20000, y: 15000 })

/** The height of the roof over a place in the frame of the wall; none where no roof is over it. */
type RoofHeight = (x: number, y: number) => number | undefined

/** A roof over the outer half of a wall, which meets its flat top on the center line and rises 1 in 2. */
const eaveAt =
  (flatTop: number): RoofHeight =>
  (_, y) =>
    y <= NEAR_MM ? flatTop + y / 2 : undefined

/** The piece of that roof over a stretch of the wall. */
function eavePiece([start, end]: [number, number], outer: number, flatTop: number): RoofPoint[] {
  const low = flatTop + outer / 2
  return [at(start, outer, low), at(end, outer, low), at(end, 0, flatTop), at(start, 0, flatTop)]
}

const PAST_BOTH_ENDS: [number, number] = [-REACH, WALL_LENGTH + REACH]
const UNDER_AN_EAVE = [eavePiece(PAST_BOTH_ENDS, OUTER, HEIGHT)]
const OUTER_TOP = HEIGHT + OUTER / 2 - UNDER_THE_ROOF

/** A level roof across the whole thickness of a wall. */
function levelPiece([start, end]: [number, number], roof: number): RoofPoint[] {
  return [
    at(start, OUTER, roof),
    at(end, OUTER, roof),
    at(end, INNER, roof),
    at(start, INNER, roof),
  ]
}

/** The lines that run along the roof, at most the gap of a cut under it. */
function linesAlongTheRoof(lines: readonly OverlayLine[], roof: RoofHeight): OverlayLine[] {
  const isUnderTheRoof = ({ x, y, height }: RoofPoint): boolean => {
    const over = roof(x, y)
    return over !== undefined && height > over - UNDER_THE_ROOF - NEAR_MM
  }
  const isLong = ({ from, to }: OverlayLine): boolean =>
    Math.hypot(to.x - from.x, to.y - from.y) > NEAR_MM
  return lines.filter(
    (line) => isLong(line) && isUnderTheRoof(line.from) && isUnderTheRoof(line.to),
  )
}

/** How many of the lines run between the two places, in either direction. */
function linesBetween(lines: readonly OverlayLine[], one: RoofPoint, other: RoofPoint): number {
  const isAt = (end: RoofPoint, place: RoofPoint): boolean =>
    Math.hypot(end.x - place.x, end.y - place.y, end.height - place.height) < NEAR_MM
  return lines.filter(
    ({ from, to }) => (isAt(from, one) && isAt(to, other)) || (isAt(from, other) && isAt(to, one)),
  ).length
}

describe.each([
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
  { where: 'at a slant far from the plan origin', placement: FAR_FROM_THE_ORIGIN },
])('the edge overlay on a wall $where that a roof cuts', ({ placement }) => {
  it('draws no line along the cut and keeps the other edges of the wall', () => {
    const run = { ...alongX(0, WALL_LENGTH), footprint: square(0, WALL_LENGTH) }

    const wall = buildCutWall({ ...run, topCut: UNDER_AN_EAVE }, placement)
    const lines = edgeOverlayLines(wall, placement)

    expect(linesAlongTheRoof(lines, eaveAt(HEIGHT))).toEqual([])
    const innerTop = [at(0, INNER, HEIGHT), at(WALL_LENGTH, INNER, HEIGHT)] as const
    expect(linesBetween(lines, ...innerTop)).toBe(1)
    const outerFoot = [at(0, OUTER, 0), at(WALL_LENGTH, OUTER, 0)] as const
    expect(linesBetween(lines, ...outerFoot)).toBe(1)
    const outerCorner = [at(0, OUTER, 0), at(0, OUTER, OUTER_TOP)] as const
    expect(linesBetween(lines, ...outerCorner)).toBe(1)
  })

  it('keeps the edge of the full height where the roof ends over the wall', () => {
    const edge = 1000
    const roof = 2300
    const topCut = [levelPiece([-REACH, edge], roof)]
    const wall = { ...alongX(0, WALL_LENGTH), footprint: square(0, WALL_LENGTH), topCut }

    const lines = edgeOverlayLines(buildCutWall(wall, placement), placement)

    const acrossTheStep = (height: number): number =>
      linesBetween(lines, at(edge, OUTER, height), at(edge, INNER, height))
    expect(acrossTheStep(roof - UNDER_THE_ROOF)).toBe(0)
    expect(acrossTheStep(HEIGHT)).toBe(1)
  })

  it.each([
    { opening: 'under the cut', head: 2100 },
    { opening: 'that passes the cut', head: 2585 },
  ])('draws no line along the cut over a window $opening', ({ head }) => {
    const wall = { sill: SILL, head, topCut: UNDER_AN_EAVE }

    const lines = edgeOverlayLines(buildCutWindowWall(wall, placement), placement)

    expect(linesAlongTheRoof(lines, eaveAt(HEIGHT))).toEqual([])
    const innerTop = lines.filter(({ from, to }) =>
      [from, to].every(
        ({ y, height }) => Math.abs(y - INNER) < NEAR_MM && Math.abs(height - HEIGHT) < NEAR_MM,
      ),
    )
    expect(innerTop).not.toEqual([])
  })

  it('draws no line along the cut of a junction fill', () => {
    const roof = 2300

    const lines = edgeOverlayLines(teeFillUnder(roof, placement), placement)

    expect(linesAlongTheRoof(lines, () => roof)).toEqual([])
    expect(lines).not.toEqual([])
  })
})

/** The fill where a second wall meets the middle of a wall, with a level roof over the first one. */
function teeFillUnder(roof: number, placement: Placement): THREE.Mesh {
  const points = [
    { x: 0, y: 0 },
    { x: SPLIT_X, y: 0 },
    { x: WALL_LENGTH, y: 0 },
    { x: SPLIT_X, y: 2000 },
  ]
  const graph: PlanarGraph = {
    vertices: points.map((point) => placement.toPlan(point)),
    edges: [
      { a: 0, b: 1, wallId: 'w1' },
      { a: 1, b: 2, wallId: 'w1' },
      { a: 1, b: 3, wallId: 'w2' },
    ],
  }
  const topCut = [levelPiece(PAST_BOTH_ENDS, roof)]
  const stem = { start: points[1]!, end: points[3]! }
  const walls = [
    placedWall({ ...alongX(0, WALL_LENGTH), topCut }, placement),
    { ...placedWall(stem, placement), id: 'wall:w2' },
  ]
  const materials = new NeutralMaterialProvider()
  const group = buildWalls({ graph, walls, openingsByWall: new Map(), materials })
  return meshesOf(group).find((mesh) => mesh.userData.junctionKey !== undefined)!
}

describe('the edge overlay on the band of wall over the head of a bay that a roof cuts', () => {
  it('draws no line along the cut and keeps the edges at the head', () => {
    const headHeight = 2200.3
    const { walls } = deriveSceneGraph(houseProject(houseFloor([southBay({ headHeight })])))
    const south = walls.find((wall) => wall.id === 'wall:south')!
    const { from, to } = south.openStretches![0]!
    const flatTop = wallHeight(south)
    const topCut = [eavePiece([from - REACH, to + REACH], -south.thickness, flatTop)]
    const group = new THREE.Group()
    addHeadBands(group, {
      graph: { vertices: [], edges: [] },
      footprints: [],
      walls: [{ ...south, topCut }],
      materials: new NeutralMaterialProvider(),
    })

    const lines = meshesOf(group).flatMap((mesh) => edgeOverlayLines(mesh))

    expect(linesAlongTheRoof(lines, eaveAt(flatTop))).toEqual([])
    const atTheHead = lines.filter(({ from: start, to: end }) =>
      [start, end].every(({ height }) => Math.abs(height - headHeight) < NEAR_MM),
    )
    expect(atTheHead).not.toEqual([])
  })
})
