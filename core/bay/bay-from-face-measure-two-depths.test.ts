import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import { bayFromFaceMeasure, type TypedBayMeasure } from './bay-from-face-measure'
import { HOUSE_WALL_THICKNESS_MM as HOST } from './bay-house-test-support'
import {
  SKEWED_BOX,
  THIN_SKEWED_BOX,
  SKEWED_CANTED,
  SHALLOWER_END_CANTED,
  UNEQUAL_ANGLE_CANTED,
} from './bay-two-depths-face-test-support'
import { expectStored, readingOf, type StoredSize } from './bay-typed-measure-test-support'

const DIGITS = 2
const FACES: BayFace[] = ['outer', 'inner']
/** The side depths that the skewed canted bay shows at its outer face. */
const CANTED_SHOWN = { start: 597.234, end: 702.872 }

interface Row {
  measure: TypedBayMeasure['measure']
  value: number
  stored: StoredSize
  /** The side depths that the face shows after the change. */
  sideDepths: { start: number; end: number }
  facets?: [number, number, number]
}

const BOX_ROWS: Row[] = [
  {
    measure: 'depth',
    value: 650,
    stored: { width: 1800, depth: 623.951, endDepth: 648.951 },
    sideDepths: { start: 622.917, end: 650 },
  },
  {
    measure: 'front',
    value: 2000,
    stored: { width: 1849.817, depth: 599.974, endDepth: 625.026 },
    sideDepths: { start: 598.966, end: 626.049 },
  },
  {
    measure: 'width',
    value: 2000,
    stored: { width: 1850, depth: 599.974, endDepth: 625.026 },
    sideDepths: { start: 598.966, end: 626.049 },
    facets: [598.966, 2000.183, 626.049],
  },
  {
    measure: 'startDepth',
    value: 610,
    stored: { width: 1800, depth: 610.615, endDepth: 625.429 },
    sideDepths: { start: 610, end: 626.049 },
  },
]

const CANTED_ROWS: Row[] = [
  {
    measure: 'startSide',
    value: 900,
    stored: { sideAngle: 41.574, endSideAngle: 45, depth: 599.953, endDepth: 699.788, width: 2400 },
    sideDepths: CANTED_SHOWN,
    facets: [900, 1088.518, 994.012],
  },
  {
    measure: 'endSide',
    value: 1100,
    stored: { sideAngle: 45, endSideAngle: 39.715, depth: 600.391, endDepth: 700.006, width: 2400 },
    sideDepths: CANTED_SHOWN,
  },
  {
    measure: 'startAngle',
    value: 60,
    stored: { sideAngle: 60, endSideAngle: 45, depth: 600.369, endDepth: 700.539, width: 2400 },
    sideDepths: CANTED_SHOWN,
    facets: [689.626, 1430.588, 994.012],
  },
  {
    measure: 'front',
    value: 1200,
    stored: { width: 2433.315, depth: 599.925, endDepth: 700.081 },
    sideDepths: CANTED_SHOWN,
  },
  {
    measure: 'width',
    value: 2500,
    stored: { width: 2437.868, depth: 599.915, endDepth: 700.092 },
    sideDepths: CANTED_SHOWN,
  },
  {
    measure: 'depth',
    value: 750,
    stored: { depth: 647.367, endDepth: 746.87, width: 2400 },
    sideDepths: { start: 644.362, end: 750 },
  },
]

function expectTyped(bay: Bay, row: Row): void {
  const { measure, value } = row

  const result = bayFromFaceMeasure(bay, HOST, { face: 'outer', measure, value })

  expectStored(result, row.stored)
  const shown = bayFaceMeasures(result, HOST, 'outer')
  expect(shown.sideDepths.start).toBeCloseTo(row.sideDepths.start, DIGITS)
  expect(shown.sideDepths.end).toBeCloseTo(row.sideDepths.end, DIGITS)
  expect(readingOf(result, 'outer', measure)).toBeCloseTo(value, DIGITS)
  row.facets?.forEach((length, facet) => {
    expect(shown.facetLengths[facet]).toBeCloseTo(length, DIGITS)
  })
}

describe('a measure typed on a skewed box bay at its outer face', () => {
  it.each(BOX_ROWS)('keeps both depth readings not typed for $measure $value', (row) => {
    expectTyped(SKEWED_BOX.bay, row)
  })

  it.each([
    { ...SKEWED_BOX, depth: 610 },
    { ...THIN_SKEWED_BOX, depth: 635 },
  ])('gives equal sides one depth for a length typed for both sides of $name', (row) => {
    const result = bayFromFaceMeasure(row.bay, HOST, {
      face: 'outer',
      measure: 'sides',
      value: 610,
    })

    expect(result.depth).toBeCloseTo(row.depth, DIGITS)
    expect(result).not.toHaveProperty('endDepth')
    expect(result).not.toHaveProperty('endSideAngle')
    const [start, , end] = bayFaceMeasures(result, HOST, 'outer').facetLengths
    expect(start).toBeCloseTo(610, DIGITS)
    expect(end).toBeCloseTo(610, DIGITS)
  })
})

describe('a measure typed on a skewed canted bay at its outer face', () => {
  it.each(CANTED_ROWS)('keeps both depth readings not typed for $measure $value', (row) => {
    expectTyped(SKEWED_CANTED.bay, row)
  })

  it.each([SKEWED_CANTED, SHALLOWER_END_CANTED])(
    'gives both sides one length and one angle at the greater depth of $name',
    ({ bay }) => {
      const result = bayFromFaceMeasure(bay, HOST, { face: 'outer', measure: 'sides', value: 900 })

      expectStored(result, { sideAngle: 51.349, depth: 702.872 })
      expect(result).not.toHaveProperty('endSideAngle')
      expect(result).not.toHaveProperty('endDepth')
      const [start, , end] = bayFaceMeasures(result, HOST, 'outer').facetLengths
      expect(start).toBeCloseTo(900, DIGITS)
      expect(end).toBeCloseTo(900, DIGITS)
    },
  )

  it('solves both depths again for one angle typed for both sides', () => {
    const result = bayFromFaceMeasure(UNEQUAL_ANGLE_CANTED.bay, HOST, {
      face: 'outer',
      measure: 'angles',
      value: 50,
    })

    expectStored(result, { sideAngle: 50, depth: 600.432, endDepth: 700.446 })
    expect(result).not.toHaveProperty('endSideAngle')
    const { sideDepths } = bayFaceMeasures(result, HOST, 'outer')
    expect(sideDepths.start).toBeCloseTo(597.81, DIGITS)
    expect(sideDepths.end).toBeCloseTo(703.164, DIGITS)
  })
})

const BOX_MEASURES: TypedBayMeasure['measure'][] = [
  'depth',
  'width',
  'front',
  'startSide',
  'endSide',
  'startDepth',
  'endDepth',
]
const CANTED_MEASURES: TypedBayMeasure['measure'][] = [...BOX_MEASURES, 'startAngle', 'endAngle']
const TWO_DEPTH_BAYS = [
  SKEWED_BOX,
  THIN_SKEWED_BOX,
  SKEWED_CANTED,
  SHALLOWER_END_CANTED,
  UNEQUAL_ANGLE_CANTED,
]

describe.each(TWO_DEPTH_BAYS)('a measure typed at the value that $name shows', ({ bay }) => {
  const measures = bay.type === 'box-bay' ? BOX_MEASURES : CANTED_MEASURES

  it.each(FACES)('returns the stored size for each measure at the %s face', (face) => {
    const before = structuredClone(bay)

    for (const measure of measures) {
      const value = readingOf(bay, face, measure)

      const result = bayFromFaceMeasure(bay, HOST, { face, measure, value })

      expect(result.width, measure).toBeCloseTo(bay.width, DIGITS)
      expect(result.depth, measure).toBeCloseTo(bay.depth, DIGITS)
      expect(result.endDepth, measure).toBeCloseTo(bay.endDepth as number, DIGITS)
      expect(result.sideAngle ?? 0, measure).toBeCloseTo(bay.sideAngle ?? 0, DIGITS)
      expect(result.endSideAngle ?? result.sideAngle ?? 0, measure).toBeCloseTo(
        bay.endSideAngle ?? bay.sideAngle ?? 0,
        DIGITS,
      )
    }
    expect(bay).toEqual(before)
  })
})
