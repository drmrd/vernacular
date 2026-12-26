import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { planToWorld, worldToPlan, type RoofPoint } from '../../core'
import { readPositions } from '../testing'

import {
  AHEAD,
  ALONG_X,
  alongX,
  AT_A_SLANT,
  at,
  BACK,
  buildCutWall,
  drawnTriangles,
  EXTERIOR,
  expectArea,
  expectCap,
  expectWallSurface,
  INNER,
  INTERIOR,
  openEdges,
  OUTER,
  REACH,
  square,
  UNDER_THE_ROOF,
  upright,
  type CutWallCase,
  type DrawnTriangle,
} from './wall-top-cut-test-support'
import { HALF_THICKNESS, HEIGHT, WALL_LENGTH } from './wall-test-support'

const HEIGHT_TOLERANCE = 0.01

/** A cut over one strip across the wall, past both ends, with its height given at every corner. */
function strip(
  [from, to]: [number, number],
  [start, end]: [number, number],
  heightAt: (x: number, y: number) => number,
): RoofPoint[] {
  const corner = (x: number, y: number): RoofPoint => at(x, y, heightAt(x, y))
  return [
    corner(start - REACH, from),
    corner(end + REACH, from),
    corner(end + REACH, to),
    corner(start - REACH, to),
  ]
}

/** A square wall from 0 to `length` under the given cut. */
function wallUnder(length: number, ...topCut: RoofPoint[][]): CutWallCase {
  return { ...alongX(0, length), footprint: square(0, length), topCut }
}

/** The corners, the middles of the edges, and the middle of a triangle. */
function samples({ corners }: DrawnTriangle): THREE.Vector3[] {
  const [a, b, c] = corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]
  const middle = new THREE.Triangle(a, b, c).getMidpoint(new THREE.Vector3())
  const halfway = (from: THREE.Vector3, to: THREE.Vector3) => from.clone().lerp(to, 0.5)
  return [a, b, c, halfway(a, b), halfway(b, c), halfway(c, a), middle]
}

describe.each([
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
])('a wall prism $where under a cut that reaches its base', ({ placement }) => {
  const trianglesOf = (wall: CutWallCase): DrawnTriangle[] =>
    drawnTriangles(buildCutWall(wall, placement), placement)

  it('stands only where a cut that crosses the base across the thickness is above it', () => {
    const rise = 25
    const roofAt = (_: number, y: number): number => (y * rise) / HALF_THICKNESS
    const foot = (UNDER_THE_ROOF * HALF_THICKNESS) / rise
    const ground = WALL_LENGTH * (INNER - foot)
    const top = rise - UNDER_THE_ROOF
    const triangles = trianglesOf(
      wallUnder(WALL_LENGTH, strip([OUTER, INNER], [0, WALL_LENGTH], roofAt)),
    )

    const heights = triangles.flatMap(({ corners }) => corners.map((corner) => corner.y))
    expect(Math.min(...heights)).toBeCloseTo(0, 2)
    expectCap(triangles, ground, (corner) => roofAt(corner.x, corner.y) - UNDER_THE_ROOF)
    const base = triangles.filter((triangle) => triangle.role === 'base')
    expectArea(base, ground)
    for (const corner of base.flatMap((triangle) => triangle.corners)) {
      expect(worldToPlan(corner).y).toBeGreaterThan(foot - HEIGHT_TOLERANCE)
    }
    expectArea(upright(triangles, INTERIOR, HALF_THICKNESS), WALL_LENGTH * top)
    const outward = planToWorld(EXTERIOR, 0)
    expect(triangles.filter(({ normal }) => normal.dot(outward) > 0.99)).toHaveLength(0)
    const end = ((INNER - foot) * top) / 2
    expectWallSurface(upright(triangles, BACK, 0), end)
    expectWallSurface(upright(triangles, AHEAD, WALL_LENGTH), end)
    expect(openEdges(triangles)).toEqual([])
  })

  it('draws nothing under a cut that lies wholly below its base', () => {
    const below = strip([OUTER, INNER], [0, WALL_LENGTH], () => -25)

    const mesh = buildCutWall(wallUnder(WALL_LENGTH, below), placement)

    expect(readPositions(mesh.geometry)).toHaveLength(0)
  })

  it('takes a step down to the base where the cut half reaches it and the other half stays up', () => {
    const crossing = 3000
    const atStart = 1000
    const drawnAt = (x: number): number => atStart * (1 - x / crossing)
    const triangles = trianglesOf(
      wallUnder(
        WALL_LENGTH,
        strip([OUTER, 0], [0, WALL_LENGTH], (x) => drawnAt(x) + UNDER_THE_ROOF),
      ),
    )

    const underTheCutLine = (atStart * crossing) / 2
    expectWallSurface(upright(triangles, EXTERIOR, 0), WALL_LENGTH * HEIGHT - underTheCutLine)
    const base = triangles.filter((triangle) => triangle.role === 'base')
    expectArea(base, (WALL_LENGTH + crossing) * HALF_THICKNESS)
    const heights = triangles.flatMap(({ corners }) => corners.map((corner) => corner.y))
    expect(Math.min(...heights)).toBeCloseTo(0, 2)
    expect(openEdges(triangles)).toEqual([])
  })
})

describe.each([
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
])('a wall prism $where where the two tops of a step cross', ({ placement }) => {
  const length = 5000
  const level = 1300
  const sloping = (x: number): number => 1000 + (x * 1500) / length
  const crossing = ((level - sloping(0)) * length) / 1500
  const wall = wallUnder(
    length,
    strip([OUTER, 0], [0, length], sloping),
    strip([0, INNER], [0, length], () => level),
  )
  const trianglesOfWall = (): DrawnTriangle[] =>
    drawnTriangles(buildCutWall(wall, placement), placement)

  it('turns the step to the lower side on each side of the crossing', () => {
    const triangles = trianglesOfWall()

    const beforeIt = ((level - sloping(0)) * crossing) / 2
    const afterIt = ((sloping(length) - level) * (length - crossing)) / 2
    expectWallSurface(upright(triangles, EXTERIOR, 0), beforeIt)
    expectWallSurface(upright(triangles, INTERIOR, 0), afterIt)
    expect(openEdges(triangles)).toEqual([])
  })

  it('stands nowhere above the higher of the two tops', () => {
    const above = trianglesOfWall()
      .flatMap(samples)
      .map((point) => {
        const { x } = worldToPlan(point)
        return point.y - (Math.max(sloping(x), level) - UNDER_THE_ROOF)
      })
      .filter((excess) => excess > HEIGHT_TOLERANCE)

    expect(above).toEqual([])
  })
})

describe.each([
  { where: 'along x', placement: ALONG_X },
  { where: 'at a slant', placement: AT_A_SLANT },
])('a wall prism $where under tops that nearly meet', ({ placement }) => {
  it('stays a closed solid where three heights at one point chain within the tolerance', () => {
    const middle = WALL_LENGTH / 2
    const flat = (from: number, to: number, height: number): RoofPoint[] => [
      at(from, OUTER, height),
      at(to, OUTER, height),
      at(to, 0, height),
      at(from, 0, height),
    ]
    const wall = wallUnder(
      WALL_LENGTH,
      flat(-REACH, middle, 2000),
      flat(middle, WALL_LENGTH + REACH, 2000.0008),
      strip([0, INNER], [0, WALL_LENGTH], () => 2000.0016),
    )

    const mesh = buildCutWall(wall, placement)

    const lost = readPositions(mesh.geometry).filter(({ x, y, z }) => !Number.isFinite(x + y + z))
    expect(lost).toHaveLength(0)
    expect(openEdges(drawnTriangles(mesh, placement))).toEqual([])
  })
})
