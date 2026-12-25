import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import type { BayFace } from './bay-face-measures'
import { bayFromFaceMeasure, type TypedBayMeasure } from './bay-from-face-measure'
import { HOUSE_WALL_THICKNESS_MM as HOST, southBay } from './bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from './bay-test-support'
import { expectStored, readingOf, type StoredSize } from './bay-typed-measure-test-support'

const DIGITS = 2

interface Step {
  measure: TypedBayMeasure['measure']
  value: number
  stored: StoredSize
  /** What the face shows afterwards as the depth of the start side and of the end side. */
  sideDepths: [start: number, end: number]
}

function typeStep(bay: Bay, face: BayFace, step: Step): Bay {
  const { measure, value, stored, sideDepths } = step

  const result = bayFromFaceMeasure(bay, HOST, { face, measure, value })

  expectStored(result, stored)
  expect(readingOf(result, face, measure)).toBeCloseTo(value, DIGITS)
  expect(readingOf(result, face, 'startDepth')).toBeCloseTo(sideDepths[0], DIGITS)
  expect(readingOf(result, face, 'endDepth')).toBeCloseTo(sideDepths[1], DIGITS)
  return result
}

describe('a side length typed on a box bay', () => {
  it.each<{ face: BayFace; stored: StoredSize; front: number }>([
    { face: 'outer', stored: { depth: 600.955, endDepth: 624.032 }, front: 1950.16 },
    { face: 'inner', stored: { depth: 598.872, endDepth: 626.145 }, front: 1650.189 },
  ])('sets the depth of that side and keeps the other, at the $face face', (row) => {
    const box = sampleBoxBay({ side: 'negative', depth: 600 })
    const step: Step = {
      measure: 'endSide',
      value: 625,
      stored: row.stored,
      sideDepths: [600, 625],
    }

    const result = typeStep(box, row.face, step)

    expect(readingOf(result, row.face, 'front')).toBeCloseTo(row.front, DIGITS)
  })

  it('keeps each depth reading through one typed measure after another', () => {
    const steps: Step[] = [
      {
        measure: 'startSide',
        value: 475,
        stored: { depth: 474.032, endDepth: 450.955 },
        sideDepths: [475, 450],
      },
      {
        measure: 'endSide',
        value: 500,
        stored: { depth: 475.955, endDepth: 499.032 },
        sideDepths: [475, 500],
      },
      {
        measure: 'depth',
        value: 600,
        stored: { depth: 575.955, endDepth: 599.032 },
        sideDepths: [575, 600],
      },
    ]
    let bay = sampleBoxBay({ side: 'negative' })

    for (const step of steps) {
      bay = typeStep(bay, 'outer', step)
    }
  })

  it.each<{ face: BayFace; wallThickness?: number; stored: StoredSize }>([
    { face: 'inner', stored: { depth: 608.872, endDepth: 636.145 } },
    { face: 'outer', wallThickness: 200, stored: { depth: 586.242, endDepth: 608.742 } },
  ])('takes both sides in turn at the $face face', ({ face, wallThickness, stored }) => {
    const box = sampleBoxBay({
      side: 'negative',
      ...(wallThickness === undefined ? {} : { wallThickness }),
    })
    const first = bayFromFaceMeasure(box, HOST, { face, measure: 'startSide', value: 610 })

    const result = bayFromFaceMeasure(first, HOST, { face, measure: 'endSide', value: 635 })

    expectStored(result, stored)
    expect(readingOf(result, face, 'startDepth')).toBeCloseTo(610, DIGITS)
    expect(readingOf(result, face, 'endDepth')).toBeCloseTo(635, DIGITS)
  })
})

describe('a new measure typed on a canted bay with one depth', () => {
  it.each<{ face: BayFace; stored: StoredSize }>([
    { face: 'outer', stored: { depth: 602.622, endDepth: 697.283 } },
    { face: 'inner', stored: { depth: 597.072, endDepth: 703.047 } },
  ])('gives it a second depth when an end depth is typed at the $face face', ({ face, stored }) => {
    typeStep(southBay(), face, {
      measure: 'endDepth',
      value: 700,
      stored: { ...stored, width: 2400, sideAngle: 45 },
      sideDepths: [600, 700],
    })
  })

  it('sets one angle and stores both, keeping the one depth, for a start angle', () => {
    const result = bayFromFaceMeasure(southBay(), HOST, {
      face: 'outer',
      measure: 'startAngle',
      value: 60,
    })

    expect(result).toEqual(southBay({ sideAngle: 60, endSideAngle: 45 }))
    expect(result).not.toHaveProperty('endDepth')
  })

  it('sets the end angle and keeps the start angle and the one depth', () => {
    const result = bayFromFaceMeasure(southBay(), HOST, {
      face: 'outer',
      measure: 'endAngle',
      value: 60,
    })

    expect(result).toEqual(southBay({ sideAngle: 45, endSideAngle: 60 }))
    expect(result).not.toHaveProperty('endDepth')
  })

  it('stores one angle for both sides when an angle is typed for both', () => {
    const result = bayFromFaceMeasure(southBay({ endSideAngle: 60 }), HOST, {
      face: 'outer',
      measure: 'angles',
      value: 50,
    })

    expect(result).toEqual(southBay({ sideAngle: 50 }))
    expect(result).not.toHaveProperty('endSideAngle')
    expect(result).not.toHaveProperty('endDepth')
  })
})

describe('a measure that a bay of this shape does not take', () => {
  const bow = sampleBowBay({ side: 'negative' })
  const box = sampleBoxBay({ side: 'negative' })
  const ignored: { bay: Bay; measure: TypedBayMeasure['measure']; value: number }[] = [
    { bay: bow, measure: 'startDepth', value: 700 },
    { bay: bow, measure: 'endDepth', value: 700 },
    { bay: bow, measure: 'startSide', value: 700 },
    { bay: bow, measure: 'startAngle', value: 60 },
    { bay: bow, measure: 'angles', value: 60 },
    { bay: box, measure: 'startAngle', value: 60 },
    { bay: box, measure: 'endAngle', value: 60 },
    { bay: box, measure: 'angles', value: 60 },
  ]

  it.each(ignored)('leaves a $bay.type as it was for $measure', ({ bay, measure, value }) => {
    const result = bayFromFaceMeasure(bay, HOST, { face: 'outer', measure, value })

    expect(result).toEqual(bay)
  })
})
