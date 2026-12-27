import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { clipConvexPolygon, halfPlaneLeftOf } from './convex-clip'
import { cutTrianglesByCovers, type Triangle } from './cut-by-covers'
import { pointInPolygon, polygonArea, polygonCentroid } from './polygon'
import { distanceToSegment } from './segment'
import {
  addedVertices,
  allTriangles,
  areaOf,
  edgesOf,
  nearTwins,
  tJoints,
  trianglesOf,
  verticesOf,
  windingsOf,
} from './testing/cut-cells'
import {
  CURVED_HEAD_FACE,
  DOOR_AND_WINDOW_FACE,
  POINTED_VOID,
  SEGMENTAL_VOID,
} from './testing/faces-with-openings'
import { box } from './testing/region-fixtures'
import { LENGTH_TOLERANCE_MM } from './tolerance'

const HALF_TOLERANCE_MM = LENGTH_TOLERANCE_MM / 2
const COST_LIMIT_TRIANGLES = 200

function at(x: number, y: number): Point {
  return { x, y }
}

function band(minY: number, maxY: number): Point[] {
  return box({ minX: 0, minY, maxX: 4000, maxY })
}

const [A, B, C, D] = [at(0, 0), at(4000, 0), at(4000, 2400), at(0, 2400)]
const FACE: Triangle[] = [
  [A, B, D],
  [B, C, D],
]
const WAINSCOT = band(0, 900)
const DIAGONAL = [at(1000, 0), at(1800, 0), at(3800, 2400), at(3000, 2400)]

function reversedTriangle([a, b, c]: Triangle): Triangle {
  return [c, b, a]
}

describe('cutting the triangles of a face by no cover or by one that changes nothing', () => {
  it('returns the input triangles unchanged and in order when there is no cover', () => {
    expect(cutTrianglesByCovers(FACE, [])).toEqual([{ cover: undefined, triangles: FACE }])
  })

  it('leaves the triangles unchanged when a cover misses them', () => {
    const beside = box({ minX: 5000, minY: 3000, maxX: 6000, maxY: 3500 })

    expect(cutTrianglesByCovers(FACE, [[beside]])).toEqual([{ cover: undefined, triangles: FACE }])
  })

  it('gives one group with the same triangles to a cover that holds them all', () => {
    const around = box({ minX: -100, minY: -100, maxX: 4100, maxY: 2500 })

    expect(cutTrianglesByCovers(FACE, [[around]])).toEqual([{ cover: 0, triangles: FACE }])
  })

  it.each([0, HALF_TOLERANCE_MM, -HALF_TOLERANCE_MM])(
    'adds nothing for cover edges that run %s mm from the outline of the face',
    (offset) => {
      const cells = cutTrianglesByCovers(FACE, [[band(offset, 2400 + offset)]])

      expect(cells).toEqual([{ cover: 0, triangles: FACE }])
    },
  )

  it.each([0, HALF_TOLERANCE_MM, -HALF_TOLERANCE_MM])(
    'adds nothing for a cover edge that runs %s mm from the edge between two triangles',
    (offset) => {
      const lowerLeft = [at(0, offset), at(4000, offset), at(0, 2400 + offset)]

      const cells = cutTrianglesByCovers(FACE, [[lowerLeft]])

      expect(cells).toHaveLength(2)
      expect(trianglesOf(cells, 0)).toEqual([FACE[0]])
      expect(trianglesOf(cells, undefined)).toEqual([FACE[1]])
    },
  )
})

describe('giving each cell of a cut face to a cover', () => {
  it('splits a face at the top of a band into the band and the rest', () => {
    const cells = cutTrianglesByCovers(FACE, [[WAINSCOT]])

    expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(4000 * 900, 0)
    expect(areaOf(trianglesOf(cells, undefined))).toBeCloseTo(4000 * 1500, 0)
  })

  it('splits a face along the slanted side of a triangular cover into two halves', () => {
    const cells = cutTrianglesByCovers(FACE, [[[A, B, C]]])

    expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo((4000 * 2400) / 2, 0)
    expect(areaOf(trianglesOf(cells, undefined))).toBeCloseTo((4000 * 2400) / 2, 0)
  })

  it('gives the overlap of two covers to the first', () => {
    const left = box({ minX: 0, minY: 0, maxX: 2500, maxY: 2400 })
    const right = box({ minX: 1500, minY: 0, maxX: 4000, maxY: 2400 })

    const cells = cutTrianglesByCovers(FACE, [[left], [right]])

    expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(2500 * 2400, 0)
    expect(areaOf(trianglesOf(cells, 1))).toBeCloseTo(1500 * 2400, 0)
    expect(areaOf(trianglesOf(cells, undefined))).toBe(0)
  })

  it('gives the cells of every piece of a cover to that cover in one group', () => {
    const cells = cutTrianglesByCovers(FACE, [[WAINSCOT, band(1950, 2400)]])

    expect(cells.filter((group) => group.cover === 0)).toHaveLength(1)
    expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(4000 * (900 + 450), 0)
  })

  it.each([
    { winding: 'counterclockwise', face: FACE, sign: 1 },
    { winding: 'clockwise', face: FACE.map(reversedTriangle), sign: -1 },
  ])('keeps $winding triangles $winding and leaves no part out', ({ face, sign }) => {
    const cells = cutTrianglesByCovers(face, [[WAINSCOT], [DIAGONAL]])

    expect(windingsOf(allTriangles(cells))).toEqual([sign])
    expect(areaOf(allTriangles(cells))).toBeCloseTo(4000 * 2400, 0)
    expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(3_600_000, 0)
    expect(areaOf(trianglesOf(cells, 1))).toBeCloseTo(1_200_000, 0)
    expect(areaOf(trianglesOf(cells, undefined))).toBeCloseTo(4_800_000, 0)
  })
})

describe('the corners of a cut face', () => {
  // Coordinates that are not round, so that a cut computed from the other end differs in its bits.
  const [E, F, G, H] = [at(13.7, 7.3), at(4001.9, 11.1), at(3996.3, 2403.7), at(9.9, 2397.1)]
  const SKEWED: Triangle[] = [
    [E, F, H],
    [F, G, H],
  ]
  const STRIPES = [
    [at(-200, -500), at(200, -500), at(2700, 2900), at(2300, 2900)],
    [at(800, -500), at(1600, -500), at(4100, 2900), at(3300, 2900)],
  ]

  it('has no corner of one triangle on the side of another', () => {
    const cells = cutTrianglesByCovers(FACE, [[WAINSCOT], [DIAGONAL]])

    expect(tJoints(allTriangles(cells))).toEqual([])
    expect(nearTwins(allTriangles(cells))).toEqual([])
  })

  it('puts each new corner on a side that was cut', () => {
    const result = allTriangles(cutTrianglesByCovers(SKEWED, [STRIPES]))

    const added = addedVertices(SKEWED, result)

    expect(added.length).toBeGreaterThan(0)
    for (const vertex of added) {
      const gaps = edgesOf(SKEWED).map(([from, to]) => distanceToSegment(vertex, from, to))
      expect(Math.min(...gaps)).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
    }
  })

  it('gives both triangles on a shared side the same cut point, bit for bit', () => {
    const result = allTriangles(cutTrianglesByCovers(SKEWED, [STRIPES]))

    const onShared = addedVertices(SKEWED, result).filter(
      (vertex) => distanceToSegment(vertex, F, H) <= 1,
    )

    expect(onShared).toHaveLength(4)
    for (const cut of onShared) {
      const around = verticesOf(
        result.filter((triangle) => triangle.some((p) => samePoint(p, cut))),
      )
      expect(around.some((p) => sideOfShared(p) > 1)).toBe(true)
      expect(around.some((p) => sideOfShared(p) < -1)).toBe(true)
    }
    expect(nearTwins(result)).toEqual([])
  })

  function samePoint(first: Point, second: Point): boolean {
    return Object.is(first.x, second.x) && Object.is(first.y, second.y)
  }

  /** Positive on one side of the shared diagonal and negative on the other, in square millimeters. */
  function sideOfShared(point: Point): number {
    return polygonArea([F, H, point])
  }
})

describe('a corner of the face that a cover edge passes within the tolerance', () => {
  const middle = at(2000, 900)
  const fan: Triangle[] = [
    [A, B, middle],
    [B, C, middle],
    [C, D, middle],
    [D, A, middle],
  ]

  it.each([HALF_TOLERANCE_MM, -HALF_TOLERANCE_MM])(
    'counts as on the edge for every triangle, with the edge %s mm above it',
    (offset) => {
      const cells = cutTrianglesByCovers(fan, [[band(0, middle.y + offset)]])
      const result = allTriangles(cells)

      expect(addedVertices(fan, result)).toHaveLength(2)
      expect(nearTwins(result, 1)).toEqual([])
      expect(tJoints(result)).toEqual([])
      expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(4000 * 900, -1)
    },
  )
})

describe('cutting a face with openings', () => {
  const doorFace: Triangle[] = [
    [A, at(1000, 0), at(1000, 2100)],
    [A, at(1000, 2100), D],
    [D, at(1000, 2100), at(1900, 2100)],
    [D, at(1900, 2100), C],
    [at(1900, 2100), at(1900, 0), B],
    [at(1900, 2100), B, C],
  ]

  it('leaves a door empty under a band', () => {
    const door = box({ minX: 1000, minY: 0, maxX: 1900, maxY: 2100 })

    const cells = cutTrianglesByCovers(doorFace, [[WAINSCOT]])

    expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(4000 * 900 - 900 * 900, 0)
    expect(areaOf(allTriangles(cells))).toBeCloseTo(areaOf(doorFace), 0)
    expect(
      allTriangles(cells).filter((triangle) => pointInPolygon(polygonCentroid(triangle), door)),
    ).toEqual([])
  })

  it('cuts the thin triangles around curved heads into cells that meet corner to corner', () => {
    const top = 1870
    const holes = [SEGMENTAL_VOID, POINTED_VOID]
    const below = halfPlaneLeftOf(at(4000, top), at(0, top))
    const openBelow = holes.reduce(
      (sum, hole) => sum + polygonArea(clipConvexPolygon(hole, below)),
      0,
    )

    const cells = cutTrianglesByCovers(CURVED_HEAD_FACE, [[band(0, top)]])
    const result = allTriangles(cells)

    expect(tJoints(result)).toEqual([])
    expect(nearTwins(result)).toEqual([])
    expect(windingsOf(result)).toEqual(windingsOf(CURVED_HEAD_FACE))
    expect(areaOf(result)).toBeCloseTo(areaOf(CURVED_HEAD_FACE), 0)
    expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(4000 * top - openBelow, 0)
    for (const vertex of addedVertices(CURVED_HEAD_FACE, result)) {
      expect(Math.abs(vertex.y - top)).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
    }
  })

  it('keeps a door, a window, a wainscot, a frieze, and a diagonal under 200 triangles', () => {
    const covers = [[WAINSCOT], [band(1950, 2400)], [DIAGONAL]]

    const result = allTriangles(cutTrianglesByCovers(DOOR_AND_WINDOW_FACE, covers))

    expect(result.length).toBeGreaterThan(DOOR_AND_WINDOW_FACE.length)
    expect(result.length).toBeLessThan(COST_LIMIT_TRIANGLES)
    expect(tJoints(result)).toEqual([])
    expect(areaOf(result)).toBeCloseTo(areaOf(DOOR_AND_WINDOW_FACE), 0)
  })
})
