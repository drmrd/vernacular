import { describe, expect, it } from 'vitest'
import { clipConvexPolygon, halfPlaneLeftOf } from './convex-clip'
import { cutTrianglesByCovers, type Triangle } from './cut-by-covers'
import { pointInPolygon, polygonArea, polygonCentroid } from './polygon'
import {
  addedVertices,
  allTriangles,
  areaOf,
  nearTwins,
  tJoints,
  trianglesOf,
  windingsOf,
} from './testing/cut-cells'
import {
  A,
  at,
  B,
  band,
  C,
  D,
  DIAGONAL,
  FACE,
  reversedTriangle,
  WAINSCOT,
} from './testing/cut-faces'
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

describe('cutting the triangles of a face by no cover or by one that changes nothing', () => {
  it('returns the input triangles unchanged and in order when there is no cover', () => {
    expect(cutTrianglesByCovers(FACE, [])).toEqual([{ cover: undefined, triangles: FACE }])
  })

  it.each([
    { where: 'above and beside', minX: 5000, minY: 3000, maxX: 6000, maxY: 3500 },
    { where: 'beside, at its height', minX: 5000, minY: 900, maxX: 6000, maxY: 1200 },
    { where: 'above, over its stretch', minX: 1000, minY: 3000, maxX: 2000, maxY: 3500 },
    {
      where: 'against its right side, within the tolerance',
      minX: 4000 - HALF_TOLERANCE_MM,
      minY: 900,
      maxX: 5000,
      maxY: 1200,
    },
    {
      where: 'against its top, within the tolerance',
      minX: 1000,
      minY: 2400 - HALF_TOLERANCE_MM,
      maxX: 2000,
      maxY: 3000,
    },
  ])('leaves the triangles unchanged when a cover lies $where', ({ minX, minY, maxX, maxY }) => {
    const cells = cutTrianglesByCovers(FACE, [[box({ minX, minY, maxX, maxY })]])

    expect(cells).toEqual([{ cover: undefined, triangles: FACE }])
  })

  it.each([
    { side: 'right side', minX: 3999, minY: 900, maxX: 5000, maxY: 1200, area: 300 },
    { side: 'bottom', minX: 1000, minY: -500, maxX: 2000, maxY: 1, area: 1000 },
  ])(
    'cuts a strip of 1 mm that a cover reaches into the face at its $side',
    ({ minX, minY, maxX, maxY, area }) => {
      const cells = cutTrianglesByCovers(FACE, [[box({ minX, minY, maxX, maxY })]])

      expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(area, 0)
      expect(areaOf(allTriangles(cells))).toBeCloseTo(4000 * 2400, 0)
    },
  )

  it('cuts as if a piece that misses the face were not there, and keeps the cover indexes', () => {
    const beside = box({ minX: 5000, minY: 1200, maxX: 6000, maxY: 1500 })
    const alone = cutTrianglesByCovers(FACE, [[WAINSCOT]])

    const cells = cutTrianglesByCovers(FACE, [[beside], [beside, WAINSCOT]])

    expect(trianglesOf(cells, 0)).toEqual([])
    expect(trianglesOf(cells, 1)).toEqual(trianglesOf(alone, 0))
    expect(trianglesOf(cells, undefined)).toEqual(trianglesOf(alone, undefined))
  })

  it('cuts as if an empty piece of a cover were not there', () => {
    const cells = cutTrianglesByCovers(FACE, [[[], WAINSCOT]])

    expect(cells).toEqual(cutTrianglesByCovers(FACE, [[WAINSCOT]]))
  })

  it('cuts along a cover side also the triangles that the cover itself does not reach', () => {
    const middle = at(2000, 900)
    const fan: Triangle[] = [
      [A, B, middle],
      [B, C, middle],
      [C, D, middle],
      [D, A, middle],
    ]
    const nearLeftSide = box({ minX: 0, minY: 1200, maxX: 500, maxY: 1500 })

    const cells = cutTrianglesByCovers(fan, [[nearLeftSide]])

    expect(tJoints(allTriangles(cells))).toEqual([])
    expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(500 * 300, 0)
  })

  it('returns no triangle for a face without any', () => {
    expect(allTriangles(cutTrianglesByCovers([], [[WAINSCOT]]))).toEqual([])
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

  it('keeps the strips beside, above and below a panel that touches no edge outside it', () => {
    const panel = box({ minX: 1000, minY: 800, maxX: 3000, maxY: 1600 })

    const cells = cutTrianglesByCovers(FACE, [[panel]])

    expect(areaOf(trianglesOf(cells, 0))).toBeCloseTo(1_600_000, 0)
    expect(areaOf(trianglesOf(cells, undefined))).toBeCloseTo(8_000_000, 0)
    expect(tJoints(allTriangles(cells))).toEqual([])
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
