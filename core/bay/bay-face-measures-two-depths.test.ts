import { describe, expect, it } from 'vitest'
import { bayAtFace, bayFaceMeasures } from './bay-face-measures'
import { facetLengths } from './bay-facets'
import { HOUSE_WALL_THICKNESS_MM as HOST, southBay } from './bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from './bay-test-support'
import {
  SKEWED_BOX,
  THIN_SKEWED_BOX,
  SKEWED_CANTED,
  SHALLOWER_END_CANTED,
  UNEQUAL_ANGLE_CANTED,
} from './bay-two-depths-face-test-support'

const DIGITS = 2

/** Worked out from the face lines of the facet walls. Lists run from the start side to the end. */
const READINGS = [
  {
    ...SKEWED_BOX,
    face: 'outer' as const,
    width: 1950,
    sideDepths: { start: 598.966, end: 626.049 },
    facets: [598.966, 1950.188, 626.049],
  },
  {
    ...SKEWED_BOX,
    face: 'inner' as const,
    width: 1650,
    sideDepths: { start: 601.034, end: 623.951 },
    facets: [601.034, 1650.159, 623.951],
  },
  {
    ...THIN_SKEWED_BOX,
    face: 'outer' as const,
    width: 1900,
    sideDepths: { start: 574.31, end: 600.699 },
    facets: [574.31, 1900.183, 600.699],
  },
  {
    ...THIN_SKEWED_BOX,
    face: 'inner' as const,
    width: 1700,
    sideDepths: { start: 625.69, end: 649.301 },
    facets: [625.69, 1700.164, 649.301],
  },
  {
    ...SKEWED_CANTED,
    face: 'outer' as const,
    width: 2462.132,
    sideDepths: { start: 597.234, end: 702.872 },
    facets: [844.616, 1166.818, 994.012],
  },
  {
    ...SKEWED_CANTED,
    face: 'inner' as const,
    width: 2337.868,
    sideDepths: { start: 602.766, end: 697.128 },
    facets: [852.44, 1042.254, 985.887],
  },
  {
    ...SHALLOWER_END_CANTED,
    face: 'outer' as const,
    width: 2462.132,
    sideDepths: { start: 702.872, end: 597.234 },
    facets: [994.012, 1166.818, 844.616],
  },
  {
    ...SHALLOWER_END_CANTED,
    face: 'inner' as const,
    width: 2337.868,
    sideDepths: { start: 697.128, end: 602.766 },
    facets: [985.887, 1042.254, 852.44],
  },
  {
    ...UNEQUAL_ANGLE_CANTED,
    face: 'outer' as const,
    width: 2474.367,
    sideDepths: { start: 597.81, end: 703.164 },
    facets: [845.431, 1474.355, 811.943],
  },
  {
    ...UNEQUAL_ANGLE_CANTED,
    face: 'inner' as const,
    width: 2325.633,
    sideDepths: { start: 602.19, end: 696.836 },
    facets: [851.626, 1324.51, 804.637],
  },
]

function expectLengths(actual: readonly number[], expected: readonly number[]): void {
  expect(actual).toHaveLength(expected.length)
  expected.forEach((length, index) => expect(actual[index]).toBeCloseTo(length, DIGITS))
}

describe.each(READINGS)('the $face face of $name', (reading) => {
  const { bay, face, width, sideDepths, facets } = reading

  it('measures the width and the facet lengths of the true outline', () => {
    const measures = bayFaceMeasures(bay, HOST, face)

    expect(measures.width).toBeCloseTo(width, DIGITS)
    expectLengths(measures.facetLengths, facets)
  })

  it('measures the depth of each side, and gives the deeper one as the depth', () => {
    const measures = bayFaceMeasures(bay, HOST, face)

    expect(measures.sideDepths).toEqual({
      start: expect.closeTo(sideDepths.start, DIGITS),
      end: expect.closeTo(sideDepths.end, DIGITS),
    })
    expect(measures.depth).toBeCloseTo(Math.max(sideDepths.start, sideDepths.end), DIGITS)
  })

  it('is where the centerlines of the bay at that face run, at the same angles', () => {
    const atFace = bayAtFace(bay, HOST, face)

    expect(atFace.width).toBeCloseTo(width, DIGITS)
    expect(atFace.depth).toBeCloseTo(sideDepths.start, DIGITS)
    expect(atFace.endDepth).toBeCloseTo(sideDepths.end, DIGITS)
    expect([atFace.type, atFace.sideAngle, atFace.endSideAngle]).toEqual([
      bay.type,
      bay.sideAngle,
      bay.endSideAngle,
    ])
    expectLengths(facetLengths(atFace), facets)
  })
})

describe('the bay at a face', () => {
  it('keeps a stored second depth that equals the first, moved to the face', () => {
    const atFace = bayAtFace(southBay({ endDepth: 600, wallThickness: 100 }), HOST, 'outer')

    expect(atFace.depth).toBeCloseTo(575, DIGITS)
    expect(atFace.endDepth).toBeCloseTo(575, DIGITS)
  })

  it.each([
    { bay: southBay(), width: 2462.132 },
    { bay: sampleBoxBay({ side: 'negative' }), width: 1950 },
  ])('stores no second depth for a $bay.type that has none', ({ bay, width }) => {
    const atFace = bayAtFace(bay, HOST, 'outer')

    expect(atFace).toEqual({ ...bay, width: expect.closeTo(width, DIGITS) })
    expect(atFace).not.toHaveProperty('endDepth')
  })
})

describe('the side depths of a bay with one depth', () => {
  it.each([southBay(), sampleBoxBay({ side: 'negative' }), sampleBowBay({ side: 'negative' })])(
    'are both the depth of the $type',
    (bay) => {
      const { depth, sideDepths } = bayFaceMeasures(bay, HOST, 'outer')

      expect(sideDepths).toEqual({ start: depth, end: depth })
    },
  )

  it('take nothing from a second depth that a bow carries', () => {
    const bow = sampleBowBay({ side: 'negative' })
    const carrying = { ...bow, endDepth: 900 }

    expect(bayFaceMeasures(carrying, HOST, 'outer')).toEqual(bayFaceMeasures(bow, HOST, 'outer'))
  })
})
