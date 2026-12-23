import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { deriveSceneGraph } from '../scene/scene-graph'
import { bayFacets, facetLengths } from './bay-facets'
import {
  HOUSE_CLEAR_AREA_MM2,
  expectPoint,
  houseFloor,
  houseProject,
} from './bay-house-test-support'
import { sampleBowBay } from './bay-test-support'

const EAST_WALL = { start: { x: 0, y: 0 }, end: { x: 8000, y: 0 } }
const WIDTH = 2400
const DEPTH = 450
const MIDDLE_X = 4000
const HALF_WALL = 75
const DIGITS = 3

/** The circle through (-w/2, 0), (0, d), and (w/2, 0), as the design gives it. */
const RADIUS = (WIDTH ** 2 / 4 + DEPTH ** 2) / (2 * DEPTH)
const CENTER_OUT = DEPTH - RADIUS
/** The angle at the center between the middle of the arc and either end of the bow. */
const HALF_ARC = Math.asin(WIDTH / 2 / RADIUS)

/** The corners of a bow of this many facets, as `{ along, out }` from the middle of the bay. */
function arcCorners(count: number) {
  return Array.from({ length: count + 1 }, (_, index) => {
    const angle = -HALF_ARC + (2 * HALF_ARC * index) / count
    return { along: RADIUS * Math.sin(angle), out: CENTER_OUT + RADIUS * Math.cos(angle) }
  })
}

function cornersOf(count: number): Point[] {
  const facets = bayFacets(sampleBowBay({ segments: count }), EAST_WALL)
  return [facets[0]!.start, ...facets.map((facet) => facet.end)]
}

describe('the facets of a bow', () => {
  it.each([3, 4, 9])('lie on the arc through the ends and the depth for %i facets', (count) => {
    const corners = cornersOf(count)

    expect(corners).toHaveLength(count + 1)
    corners.forEach((corner, index) => {
      const expected = arcCorners(count)[index]!
      expectPoint(corner, { x: MIDDLE_X + expected.along, y: expected.out })
      expect(Math.hypot(corner.x - MIDDLE_X, corner.y - CENTER_OUT)).toBeCloseTo(RADIUS, DIGITS)
    })
    expectPoint(corners[0], { x: 2800, y: 0 })
    expectPoint(corners[count], { x: 5200, y: 0 })
  })

  it.each([3, 9])('join end to end and have the same length for %i facets', (count) => {
    const facets = bayFacets(sampleBowBay({ segments: count }), EAST_WALL)
    const chord = 2 * RADIUS * Math.sin(HALF_ARC / count)

    facets.slice(1).forEach((facet, index) => expectPoint(facet.start, facets[index]!.end))
    facets.forEach((facet) => {
      expect(Math.hypot(facet.end.x - facet.start.x, facet.end.y - facet.start.y)).toBeCloseTo(
        chord,
        DIGITS,
      )
    })
    expect(facetLengths(sampleBowBay({ segments: count }))).toHaveLength(count)
    facetLengths(sampleBowBay({ segments: count })).forEach((length) =>
      expect(length).toBeCloseTo(chord, DIGITS),
    )
  })

  it('reach the full depth when the count is even, and fall a little short of it when it is odd', () => {
    const deepest = (count: number) => Math.max(...cornersOf(count).map((corner) => corner.y))

    expect(deepest(4)).toBeCloseTo(DEPTH, DIGITS)
    expect(deepest(3)).toBeCloseTo(CENTER_OUT + RADIUS * Math.cos(HALF_ARC / 3), DIGITS)
    expect(deepest(3)).toBeLessThan(DEPTH - 1)
  })

  it('have ids that name the bay and the number of the facet, nearest the wall start first', () => {
    const facets = bayFacets(sampleBowBay({ id: 'bow', segments: 4 }), EAST_WALL)

    expect(facets.map((facet) => facet.id)).toEqual([
      'bay:bow:facet:0',
      'bay:bow:facet:1',
      'bay:bow:facet:2',
      'bay:bow:facet:3',
    ])
    expect(facets.map((facet) => facet.index)).toEqual([0, 1, 2, 3])
  })
})

/** The corners of the room inside a bow on the outside of the south wall of the sample house. */
function roomGainAtInnerFace(count: number): number {
  const centerline = arcCorners(count).map(({ along, out }) => ({ x: MIDDLE_X + along, y: -out }))
  // Each facet line moves half a wall toward the room, and the first and last meet the inner face
  // of the south wall at y = 75. A corner is where two neighboring lines cross.
  const lines = centerline.slice(1).map((end, index) => {
    const start = centerline[index]!
    const length = Math.hypot(end.x - start.x, end.y - start.y)
    const along = { x: (end.x - start.x) / length, y: (end.y - start.y) / length }
    return {
      point: { x: start.x - along.y * HALF_WALL, y: start.y + along.x * HALF_WALL },
      along,
    }
  })
  const wall = { point: { x: 0, y: HALF_WALL }, along: { x: 1, y: 0 } }
  const cross = (first: (typeof lines)[number], second: (typeof lines)[number]): Point => {
    const determinant = first.along.y * second.along.x - first.along.x * second.along.y
    const across =
      ((second.point.x - first.point.x) * second.along.y -
        (second.point.y - first.point.y) * second.along.x) /
      -determinant
    return {
      x: first.point.x + first.along.x * across,
      y: first.point.y + first.along.y * across,
    }
  }
  const ring = [
    cross(wall, lines[0]!),
    ...lines.slice(1).map((line, index) => cross(lines[index]!, line)),
    cross(wall, lines[lines.length - 1]!),
  ]
  const twice = ring.reduce((sum, corner, index) => {
    const next = ring[(index + 1) % ring.length]!
    return sum + corner.x * next.y - next.x * corner.y
  }, 0)
  return Math.abs(twice) / 2
}

describe('the room behind a bow', () => {
  it.each([3, 9])('counts the floor inside the facets for %i facets', (count) => {
    const bow = sampleBowBay({ segments: count, side: 'negative' })

    const [room] = deriveSceneGraph(houseProject(houseFloor([bow]))).rooms

    expect(room?.area).toBeCloseTo(HOUSE_CLEAR_AREA_MM2 + roomGainAtInnerFace(count), -1)
    expect(room?.area).toBeGreaterThan(HOUSE_CLEAR_AREA_MM2)
  })
})
