import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { expandBays } from './bay-expansion'
import { bayFaceMeasures, facetFaceSpans, type BayFace } from './bay-face-measures'
import { facetLengths } from './bay-facets'
import { HOUSE_WALL_THICKNESS_MM as HOST, houseFloor, southBay } from './bay-house-test-support'
import { FACE_PAST_MITER_MM } from './bay-miter-test-support'
import { SAMPLE_GLAZING, sampleBowBay } from './bay-test-support'
import {
  SKEWED_BOX,
  THIN_SKEWED_BOX,
  SKEWED_CANTED,
  SHALLOWER_END_CANTED,
  UNEQUAL_ANGLE_CANTED,
} from './bay-two-depths-face-test-support'

const DIGITS = 2

interface FaceSpans {
  name: string
  bay: Bay
  face: BayFace
  spans: [start: number, end: number][]
}

/** From the start of each centerline to where one face of its facet starts and ends. */
const SPANS: FaceSpans[] = [
  {
    ...SKEWED_BOX,
    face: 'outer',
    spans: [
      [75, 673.966],
      [-73.966, 1876.223],
      [-76.049, 550],
    ],
  },
  {
    ...SKEWED_BOX,
    face: 'inner',
    spans: [
      [-75, 526.034],
      [73.966, 1724.125],
      [76.049, 700],
    ],
  },
  {
    ...THIN_SKEWED_BOX,
    face: 'outer',
    spans: [
      [75, 649.31],
      [-49.31, 1850.873],
      [-50.699, 550],
    ],
  },
  {
    ...THIN_SKEWED_BOX,
    face: 'inner',
    spans: [
      [-75, 550.69],
      [49.31, 1749.474],
      [50.699, 700],
    ],
  },
  {
    ...SKEWED_CANTED,
    face: 'outer',
    spans: [
      [31.066, 875.682],
      [-27.154, 1139.664],
      [-35.128, 958.883],
    ],
  },
  {
    ...SKEWED_CANTED,
    face: 'inner',
    spans: [
      [-31.066, 821.374],
      [27.154, 1069.408],
      [35.128, 1021.016],
    ],
  },
  {
    ...SHALLOWER_END_CANTED,
    face: 'outer',
    spans: [
      [31.066, 1025.078],
      [-35.128, 1131.69],
      [-27.154, 817.462],
    ],
  },
  {
    ...SHALLOWER_END_CANTED,
    face: 'inner',
    spans: [
      [-31.066, 954.821],
      [35.128, 1077.382],
      [27.154, 879.594],
    ],
  },
  {
    ...UNEQUAL_ANGLE_CANTED,
    face: 'outer',
    spans: [
      [31.066, 876.497],
      [-27.968, 1446.386],
      [-46.954, 764.989],
    ],
  },
  {
    ...UNEQUAL_ANGLE_CANTED,
    face: 'inner',
    spans: [
      [-31.066, 820.56],
      [27.968, 1352.478],
      [46.954, 851.592],
    ],
  },
]

describe.each(SPANS)('the facets of $name at the $face face', (reading) => {
  const { bay, face, spans } = reading

  it('start and end where that face meets its neighbors', () => {
    const actual = facetFaceSpans(bay, HOST, face)

    expect(actual).toHaveLength(spans.length)
    spans.forEach(([start, end], facet) => {
      expect(actual[facet]?.start, `start of facet ${facet}`).toBeCloseTo(start, DIGITS)
      expect(actual[facet]?.end, `end of facet ${facet}`).toBeCloseTo(end, DIGITS)
    })
  })

  it('span the lengths that the face measures give', () => {
    const { facetLengths: measured } = bayFaceMeasures(bay, HOST, face)
    const spanned = facetFaceSpans(bay, HOST, face).map(({ start, end }) => end - start)

    expect(spanned).toHaveLength(measured.length)
    measured.forEach((length, facet) => expect(spanned[facet]).toBeCloseTo(length, DIGITS))
  })
})

describe('the spans of a bow that carries a second depth', () => {
  it('are those of the bow without it', () => {
    const bow = sampleBowBay({ side: 'negative' })
    const carrying = { ...bow, endDepth: 900 }

    expect(facetFaceSpans(carrying, HOST, 'outer')).toEqual(facetFaceSpans(bow, HOST, 'outer'))
  })
})

/** How far the shorter face stands back from each corner of the skewed canted bay, on 150 mm walls. */
const HOST_END_SETBACK_MM = 31.066
/** The start side turns 39.806 degrees at the front, and the end side 50.194. */
const START_FRONT_SETBACK_MM = 27.154
const END_FRONT_SETBACK_MM = 35.128

describe('the windows of a skewed canted bay whose glazing asks for no jamb', () => {
  it('keep the miter floor of the real turn at each front corner', () => {
    const bay = southBay({ endDepth: 700, glazing: { ...SAMPLE_GLAZING, jamb: 0 } })
    const jambs = [
      HOST_END_SETBACK_MM,
      START_FRONT_SETBACK_MM,
      END_FRONT_SETBACK_MM,
      HOST_END_SETBACK_MM,
    ].map((setback) => setback + FACE_PAST_MITER_MM)

    const windows = expandBays(houseFloor([bay])).windows

    expect(windows).toHaveLength(3)
    facetLengths(bay).forEach((length, facet) => {
      const [start, end] = [jambs[facet]!, jambs[facet + 1]!]
      const width = length - start - end

      expect(windows[facet]?.width, `width on facet ${facet}`).toBeCloseTo(width, DIGITS)
      expect(windows[facet]?.position, `middle on facet ${facet}`).toBeCloseTo(
        start + width / 2,
        DIGITS,
      )
    })
  })
})
