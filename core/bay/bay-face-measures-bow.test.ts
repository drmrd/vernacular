import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import type { Point } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { bayFaceMeasures, facetFaceSpans, type BayFace } from './bay-face-measures'
import { HOUSE_WALL_THICKNESS_MM, houseFloor } from './bay-house-test-support'
import { sampleBowBay } from './bay-test-support'

const DIGITS = 2
const HOST_FACE_MM = HOUSE_WALL_THICKNESS_MM / 2

interface Case {
  size: string
  width: number
  depth: number
  segments: number
  face: BayFace
  /** What the face shows, in millimeters: the width, the depth, and one facet between two facets. */
  shown: { width: number; depth: number; facetLength: number }
}

/**
 * With w and d the stored width and depth, n the count, h and f half the host and facet
 * thickness (75 both), R = (w^2 / 4 + d^2) / (2 d), T = 2 atan(2 d / w), t = 2 T / n, a = T - t / 2,
 * and L = 2 R sin(t / 2), and s = +1 at the outer face and -1 at the inner face:
 * width = w + s 2 (f - h cos a) / sin a; depth = d - R (1 - cos(t / 2)) + s (f - h) for an odd n
 * and d + s (f / cos(t / 2) - h) for an even n; facet length = L + s 2 f tan(t / 2).
 */
const CASES: Case[] = [
  {
    size: '2400 by 450',
    width: 2400,
    depth: 450,
    segments: 5,
    face: 'outer',
    shown: { width: 2444.275, depth: 431.24, facetLength: 543.684 },
  },
  {
    size: '2400 by 450',
    width: 2400,
    depth: 450,
    segments: 5,
    face: 'inner',
    shown: { width: 2355.725, depth: 431.24, facetLength: 500.334 },
  },
  {
    size: '2400 by 450',
    width: 2400,
    depth: 450,
    segments: 4,
    face: 'outer',
    shown: { width: 2441.365, depth: 451.223, facetLength: 678.451 },
  },
  {
    size: '2400 by 450',
    width: 2400,
    depth: 450,
    segments: 4,
    face: 'inner',
    shown: { width: 2358.635, depth: 448.777, facetLength: 624.05 },
  },
  {
    size: '2400 by 450',
    width: 2400,
    depth: 450,
    segments: 3,
    face: 'outer',
    shown: { width: 2436.577, depth: 398.047, facetLength: 901.286 },
  },
  {
    size: '2400 by 450',
    width: 2400,
    depth: 450,
    segments: 9,
    face: 'inner',
    shown: { width: 2350.473, depth: 444.203, facetLength: 278.71 },
  },
  {
    size: '2000 by 300',
    width: 2000,
    depth: 300,
    segments: 4,
    face: 'outer',
    shown: { width: 2033.321, depth: 300.803, facetLength: 549.623 },
  },
  {
    size: '2800 by 650',
    width: 2800,
    depth: 650,
    segments: 6,
    face: 'outer',
    shown: { width: 2856.842, depth: 650.794, facetLength: 551.109 },
  },
]

function bowOf({ width, depth, segments }: Case): Bay {
  return sampleBowBay({ width, depth, segments, side: 'negative' })
}

const title = ({ size, segments, face }: Case): string => `${size} with ${segments} facets, ${face}`

describe('the measures of a bow at its outer and inner face', () => {
  it.each(CASES)(
    'give the width, the depth, and the facet length of a bow of $size, $segments facets, at the $face face',
    (testCase) => {
      const measures = bayFaceMeasures(bowOf(testCase), HOUSE_WALL_THICKNESS_MM, testCase.face)

      expect(measures.width).toBeCloseTo(testCase.shown.width, DIGITS)
      expect(measures.depth).toBeCloseTo(testCase.shown.depth, DIGITS)
      expect(measures.facetLengths).toHaveLength(testCase.segments)
      measures.facetLengths
        .slice(1, -1)
        .forEach((length) => expect(length).toBeCloseTo(testCase.shown.facetLength, DIGITS))
    },
  )

  it('does not change the record', () => {
    const bow = sampleBowBay({ side: 'negative' })
    const before = structuredClone(bow)

    bayFaceMeasures(bow, HOUSE_WALL_THICKNESS_MM, 'outer')

    expect(bow).toEqual(before)
  })
})

describe('the spans of the faces of the facets of the sample bow', () => {
  const lengthsAt = (face: BayFace): number[] =>
    facetFaceSpans(sampleBowBay({ side: 'negative' }), HOUSE_WALL_THICKNESS_MM, face).map(
      ({ start, end }) => end - start,
    )

  it('are longer at the outer face than at the inner face, and the two end facets differ from the rest', () => {
    const [firstOuter, ...outer] = lengthsAt('outer')
    const [firstInner, ...inner] = lengthsAt('inner')

    expect(firstOuter).toBeCloseTo(510.709, DIGITS)
    expect(outer[3]).toBeCloseTo(510.709, DIGITS)
    outer.slice(0, 3).forEach((length) => expect(length).toBeCloseTo(543.684, DIGITS))
    expect(firstInner).toBeCloseTo(533.309, DIGITS)
    expect(inner[3]).toBeCloseTo(533.309, DIGITS)
    inner.slice(0, 3).forEach((length) => expect(length).toBeCloseTo(500.334, DIGITS))
  })
})

/** The two corners of one derived facet wall on each of its faces, from the real wall network. */
type FacetFaces = Record<BayFace, [Point, Point]>

const meanY = (pair: [Point, Point]): number => (pair[0].y + pair[1].y) / 2
const distanceBetween = (from: Point, to: Point): number => Math.hypot(to.x - from.x, to.y - from.y)
/** The corner of a pair that lies nearer the host wall: the host runs along y = 0 and the bow below. */
const nearerTheHost = (pair: [Point, Point]): Point => (pair[0].y > pair[1].y ? pair[0] : pair[1])

function facetFacesOf(bay: Bay): FacetFaces[] {
  const { network } = deriveFloorPlanGeometry(houseFloor([bay]))
  return Array.from({ length: bay.segments ?? 0 }, (_, index) => {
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

describe('the measures of a bow against the corners of its derived facet walls', () => {
  it.each(CASES.map((testCase) => [title(testCase), testCase] as const))(
    'agree for %s, where the end facets are mitered to the host',
    (_name, testCase) => {
      const facets = facetFacesOf(bowOf(testCase))
      const { face } = testCase
      const hostY = face === 'outer' ? -HOST_FACE_MM : HOST_FACE_MM
      const measures = bayFaceMeasures(bowOf(testCase), HOUSE_WALL_THICKNESS_MM, face)
      const first = facets[0] as FacetFaces
      const last = facets[facets.length - 1] as FacetFaces

      expect(measures.width).toBeCloseTo(
        distanceBetween(nearerTheHost(first[face]), nearerTheHost(last[face])),
        DIGITS,
      )
      expect(measures.depth).toBeCloseTo(
        hostY - Math.min(...facets.flatMap((facet) => facet[face].map(({ y }) => y))),
        DIGITS,
      )
      facets
        .slice(1, -1)
        .forEach((facet, index) =>
          expect(measures.facetLengths[index + 1]).toBeCloseTo(
            distanceBetween(facet[face][0], facet[face][1]),
            DIGITS,
          ),
        )
    },
  )
})
