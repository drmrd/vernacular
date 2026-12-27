import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { cutTrianglesByCovers, type Triangle } from './cut-by-covers'
import { polygonArea } from './polygon'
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
import { LENGTH_TOLERANCE_MM } from './tolerance'

const HALF_TOLERANCE_MM = LENGTH_TOLERANCE_MM / 2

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

  it('computes the same point from both ends of a side that many cover sides cross', () => {
    // Opposite leans, so that the cells inside the face share cut sides too.
    const covers = [leaningStripes(101.3, 1297.9), leaningStripes(307.9, -903.1)]

    const result = allTriangles(cutTrianglesByCovers(SKEWED, covers))

    expect(nearTwins(result)).toEqual([])
  })

  it.each([
    { winding: 'counterclockwise', face: FACE, sign: 1 },
    { winding: 'clockwise', face: FACE.map(reversedTriangle), sign: -1 },
  ])(
    'makes no triangle without area of $winding triangles when a cover side runs through corners',
    ({ face, sign }) => {
      const cells = cutTrianglesByCovers(face, [[[A, B, C]]])

      expect(windingsOf(allTriangles(cells))).toEqual([sign])
    },
  )

  function leaningStripes(start: number, lean: number): Point[][] {
    return Array.from({ length: 6 }, (_, index) => {
      const x = start + 613.7 * index
      return [at(x, -500), at(x + 211.3, -500), at(x + 211.3 + lean, 2900), at(x + lean, 2900)]
    })
  }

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
