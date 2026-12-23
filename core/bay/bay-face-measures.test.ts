import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import type { Point } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { bayFaceMeasures } from './bay-face-measures'
import { HOUSE_WALL_THICKNESS_MM, houseFloor, southBay } from './bay-house-test-support'
import { sampleBoxBay } from './bay-test-support'

const FACE_FRACTION_DIGITS = 2
const HOST_FACE_MM = HOUSE_WALL_THICKNESS_MM / 2

interface Measures {
  width: number
  depth: number
  /** The start side, the front, the end side. */
  facetLengths: number[]
}

interface Case {
  name: string
  bay: Bay
  outer: Measures
  inner: Measures
}

/**
 * Worked by hand, with h half the host thickness (75), f half the facet thickness, and a a side
 * angle. A face line of a side lies f beside its centerline and the host face lies h beside the
 * host centerline, so they cross (h cos a - f) / sin a along the host from the centerline corner,
 * toward the middle of the bay at the outer face and away from it at the inner face. The depth
 * runs from the host face to the front face: d + f - h outside and d - f + h inside. A side
 * facet is as long as its depth over sin a, and the front is what the sides leave of the width.
 */
const CASES: Case[] = [
  {
    name: 'a canted bay with equal sides',
    // The term is 75 (tan 22.5 + tan 22.5) = 62.13: 2400 + 62.13 = 2462.13 outside.
    bay: southBay(),
    outer: { width: 2462.13, depth: 600, facetLengths: [848.53, 1262.13, 848.53] },
    inner: { width: 2337.87, depth: 600, facetLengths: [848.53, 1137.87, 848.53] },
  },
  {
    name: 'a canted bay with unequal sides',
    // 75 (tan 22.5 + tan 30) = 74.37. Sides: 600 / sin 45 = 848.53 and 600 / sin 60 = 692.82.
    // The front at the centerlines is 2400 - 600 - 600 / tan 60 = 1453.59.
    bay: southBay({ endSideAngle: 60 }),
    outer: { width: 2474.37, depth: 600, facetLengths: [848.53, 1527.96, 692.82] },
    inner: { width: 2325.63, depth: 600, facetLengths: [848.53, 1379.22, 692.82] },
  },
  {
    name: 'a box bay',
    // Square sides: cos a is 0 and sin a is 1, so each face moves by f: 1800 + 150 outside.
    bay: sampleBoxBay({ side: 'negative' }),
    outer: { width: 1950, depth: 450, facetLengths: [450, 1950, 450] },
    inner: { width: 1650, depth: 450, facetLengths: [450, 1650, 450] },
  },
  {
    name: 'a canted bay whose facet walls are thinner than the host wall',
    // f = 50: the sides cross the host faces (75 cos 45 - 50) / sin 45 = 4.29 from the corner at
    // 2800, so the outside width is 2400 - 8.58 = 2391.42 and the inside width 2408.58. The depth
    // is 600 + 50 - 75 = 575 outside and 600 - 50 + 75 = 625 inside; the sides are 575 and 625
    // over sin 45, and the front at 2400 - 2 x 600 = 1200 centerline is 1200 + 41.42 outside.
    bay: southBay({ wallThickness: 100 }),
    outer: { width: 2391.42, depth: 575, facetLengths: [813.17, 1241.42, 813.17] },
    inner: { width: 2408.58, depth: 625, facetLengths: [883.88, 1158.58, 883.88] },
  },
]

function expectMeasures(actual: Measures, expected: Measures): void {
  expect(actual.width).toBeCloseTo(expected.width, FACE_FRACTION_DIGITS)
  expect(actual.depth).toBeCloseTo(expected.depth, FACE_FRACTION_DIGITS)
  expect(actual.facetLengths).toHaveLength(expected.facetLengths.length)
  expected.facetLengths.forEach((length, index) =>
    expect(actual.facetLengths[index]).toBeCloseTo(length, FACE_FRACTION_DIGITS),
  )
}

describe('the measures of a bay at its outer and inner face', () => {
  describe.each(CASES)('for $name', ({ bay, outer, inner }) => {
    it('gives the width, the depth, and the facet lengths at the outer face', () => {
      expectMeasures(bayFaceMeasures(bay, HOUSE_WALL_THICKNESS_MM, 'outer'), outer)
    })

    it('gives the width, the depth, and the facet lengths at the inner face', () => {
      expectMeasures(bayFaceMeasures(bay, HOUSE_WALL_THICKNESS_MM, 'inner'), inner)
    })
  })

  it('does not change the record', () => {
    const bay = southBay({ endSideAngle: 60 })
    const before = structuredClone(bay)

    bayFaceMeasures(bay, HOUSE_WALL_THICKNESS_MM, 'outer')

    expect(bay).toEqual(before)
  })
})

/** The four corners of one derived facet wall on each of its faces, from the real wall network. */
interface FacetFaces {
  outer: [Point, Point]
  inner: [Point, Point]
}

const meanY = (pair: [Point, Point]): number => (pair[0].y + pair[1].y) / 2
const distanceBetween = (from: Point, to: Point): number => Math.hypot(to.x - from.x, to.y - from.y)
/** The corner of a pair that lies nearer the host wall: the host runs along y = 0 here. */
const nearerTheHost = (pair: [Point, Point]): Point => (pair[0].y > pair[1].y ? pair[0] : pair[1])

function facetFacesOf(bay: Bay): FacetFaces[] {
  const { network } = deriveFloorPlanGeometry(houseFloor([bay]))
  return [0, 1, 2].map((index) => {
    const edge = network.edges.find(({ wallId }) => wallId === `bay:${bay.id}:facet:${index}`)
    const footprint = network.footprints[edge?.index ?? -1]
    if (footprint === undefined) throw new Error(`no footprint for facet ${index}`)
    const sides: [[Point, Point], [Point, Point]] = [
      [footprint.aMinus, footprint.bMinus],
      [footprint.aPlus, footprint.bPlus],
    ]
    const [outer, inner] = meanY(sides[0]) < meanY(sides[1]) ? sides : [sides[1], sides[0]]
    return { outer, inner }
  })
}

describe('the measures of a bay against the corners of its derived facet walls', () => {
  it.each(CASES)('agree for $name, where the facet walls are mitered to the host', ({ bay }) => {
    const [start, front, end] = facetFacesOf(bay) as [FacetFaces, FacetFaces, FacetFaces]
    const faces = [
      { face: 'outer' as const, hostY: -HOST_FACE_MM },
      { face: 'inner' as const, hostY: HOST_FACE_MM },
    ]
    for (const { face, hostY } of faces) {
      const measures = bayFaceMeasures(bay, HOUSE_WALL_THICKNESS_MM, face)
      const ends = [start, end].map((facet) => nearerTheHost(facet[face]))

      expect(measures.width).toBeCloseTo(
        distanceBetween(ends[0] as Point, ends[1] as Point),
        FACE_FRACTION_DIGITS,
      )
      expect(measures.depth).toBeCloseTo(
        hostY - Math.min(...front[face].map(({ y }) => y)),
        FACE_FRACTION_DIGITS,
      )
      expect(measures.facetLengths).toHaveLength(3)
      ;[start, front, end].forEach((facet, index) =>
        expect(measures.facetLengths[index]).toBeCloseTo(
          distanceBetween(facet[face][0], facet[face][1]),
          FACE_FRACTION_DIGITS,
        ),
      )
    }
  })
})
