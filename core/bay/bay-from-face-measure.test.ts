import { describe, expect, it } from 'vitest'
import { toRadians } from '../environment/angle-units'
import type { Bay } from '../model/bay'
import { bayFaceMeasures } from './bay-face-measures'
import { bayFromFaceMeasure } from './bay-from-face-measure'
import { HOUSE_WALL_THICKNESS_MM, southBay } from './bay-house-test-support'
import { sampleBoxBay } from './bay-test-support'

const DIGITS = 2
const ANGLE_DIGITS = 3
const HOST = HOUSE_WALL_THICKNESS_MM

type Face = 'outer' | 'inner'

/** The angle of the side at the end of the host wall, which falls back to the start side. */
function endAngleOf(bay: Bay): number | undefined {
  return bay.endSideAngle ?? bay.sideAngle
}

/** The record less the fields a typed measure may change. */
function untouchedBy(bay: Bay): Omit<Bay, 'depth' | 'width' | 'sideAngle' | 'endSideAngle'> {
  const { depth, width, sideAngle, endSideAngle, ...rest } = bay
  void [depth, width, sideAngle, endSideAngle]
  return rest
}

/**
 * Worked by hand for the sample bay: 2400 wide and 600 deep at the centerlines, 45 degrees on both
 * sides, facet walls as thick as the host (150 mm, so h and f are 75). The outer width is
 * 2400 + 75 (tan 22.5 + tan 22.5) = 2462.13 and the outer front 1200 + 62.13 = 1262.13; the inner
 * ones are 2337.87 and 1137.87. The depth is 600 at both faces.
 */
describe('the stored values that follow from a measure typed at a face', () => {
  it.each<[Face, number]>([
    ['outer', 2562.13],
    ['inner', 2437.87],
  ])('keeps the depth and the angles when a width is typed at the %s face', (face, value) => {
    const bay = southBay()

    const result = bayFromFaceMeasure(bay, HOST, { face, measure: 'width', value })

    expect(result.width).toBeCloseTo(2500, DIGITS)
    expect(result.depth).toBe(600)
    expect(result.sideAngle).toBe(45)
    expect(endAngleOf(result)).toBe(45)
  })

  it.each<[Face, number]>([
    ['outer', 1362.13],
    ['inner', 1237.87],
  ])('changes the width about the middle when a front is typed at the %s face', (face, value) => {
    const bay = southBay()

    // The centerline front is 1300 and the sides reach 600 each: 1300 + 2 x 600 = 2500.
    const result = bayFromFaceMeasure(bay, HOST, { face, measure: 'front', value })

    expect(result.width).toBeCloseTo(2500, DIGITS)
    expect(result.position).toBe(bay.position)
    expect(result.depth).toBe(600)
    expect(result.sideAngle).toBe(45)
    expect(endAngleOf(result)).toBe(45)
  })

  it('reads a front of a bay with unequal sides against the reach of both sides', () => {
    const bay = southBay({ endSideAngle: 60 })

    // 75 (tan 22.5 + tan 30) = 74.37; the centerline front is 1553.59 and the sides reach 600 and
    // 600 / tan 60 = 346.41, so the width is 1553.59 + 600 + 346.41 = 2500.
    const result = bayFromFaceMeasure(bay, HOST, {
      face: 'outer',
      measure: 'front',
      value: 1627.96,
    })

    expect(result.width).toBeCloseTo(2500, DIGITS)
    expect(result.sideAngle).toBe(45)
    expect(endAngleOf(result)).toBe(60)
  })

  it.each<[Face, number]>([
    ['outer', 700],
    ['inner', 700],
  ])('keeps the width and the angles when a depth is typed at the %s face', (face, value) => {
    const result = bayFromFaceMeasure(southBay(), HOST, { face, measure: 'depth', value })

    expect(result.depth).toBeCloseTo(700, DIGITS)
    expect(result.width).toBe(2400)
    expect(result.sideAngle).toBe(45)
    expect(endAngleOf(result)).toBe(45)
  })

  it('reads a depth against the thickness of the facet walls when they are thinner than the host', () => {
    const bay = southBay({ wallThickness: 100 })

    // f = 50 and h = 75: the outer depth is d + f - h = d - 25 and the inner depth is d + 25.
    const outer = bayFromFaceMeasure(bay, HOST, { face: 'outer', measure: 'depth', value: 675 })
    const inner = bayFromFaceMeasure(bay, HOST, { face: 'inner', measure: 'depth', value: 725 })

    expect(outer.depth).toBeCloseTo(700, DIGITS)
    expect(inner.depth).toBeCloseTo(700, DIGITS)
  })

  it('sets the angle of the start side from its length and keeps the depth, the width, and the other side', () => {
    const bay = southBay()

    // A side 1000 long over a depth of 600: sin a = 600 / 1000, so a is 36.8699 degrees.
    const result = bayFromFaceMeasure(bay, HOST, {
      face: 'outer',
      measure: 'startSide',
      value: 1000,
    })

    expect(result.sideAngle).toBeCloseTo(36.8699, ANGLE_DIGITS)
    expect(endAngleOf(result)).toBe(45)
    expect(result.depth).toBe(600)
    expect(result.width).toBe(2400)
  })

  it('sets the angle of the end side from its length and leaves the start side alone', () => {
    const result = bayFromFaceMeasure(southBay(), HOST, {
      face: 'inner',
      measure: 'endSide',
      value: 1000,
    })

    expect(result.sideAngle).toBe(45)
    expect(endAngleOf(result)).toBeCloseTo(36.8699, ANGLE_DIGITS)
    expect(result.depth).toBe(600)
    expect(result.width).toBe(2400)
  })

  it('reads a side length against the depth at the face when the facet walls are thinner', () => {
    const bay = southBay({ wallThickness: 100 })

    // The outer depth is 575, so sin a = 575 / 1000.
    const result = bayFromFaceMeasure(bay, HOST, {
      face: 'outer',
      measure: 'startSide',
      value: 1000,
    })

    expect(Math.sin(toRadians(result.sideAngle ?? 0))).toBeCloseTo(0.575, ANGLE_DIGITS)
    expect(result.depth).toBe(600)
  })

  it('does not change the record it was given', () => {
    const bay = southBay()
    const before = structuredClone(bay)

    bayFromFaceMeasure(bay, HOST, { face: 'outer', measure: 'startSide', value: 1000 })

    expect(bay).toEqual(before)
  })
})

describe('a measure typed at the value the face already shows', () => {
  const bays: [string, Bay][] = [
    ['a canted bay with equal sides', southBay()],
    ['a canted bay with unequal sides', southBay({ endSideAngle: 60 })],
    ['a canted bay with thin facet walls', southBay({ wallThickness: 100 })],
    ['a box bay', sampleBoxBay({ side: 'negative' })],
  ]
  const faces: Face[] = ['outer', 'inner']

  it.each(
    bays.flatMap(([name, bay]) => faces.map((face): [string, Bay, Face] => [name, bay, face])),
  )(
    'returns the record for %s at the %s face for a width, a depth, and a front',
    (_name, bay, face) => {
      const shown = bayFaceMeasures(bay, HOST, face)
      const typed = [
        { measure: 'width' as const, value: shown.width },
        { measure: 'depth' as const, value: shown.depth },
        { measure: 'front' as const, value: shown.facetLengths[1] as number },
      ]

      for (const { measure, value } of typed) {
        const result = bayFromFaceMeasure(bay, HOST, { face, measure, value })

        expect(result.width, measure).toBeCloseTo(bay.width, DIGITS)
        expect(result.depth, measure).toBeCloseTo(bay.depth, DIGITS)
        expect(result.sideAngle, measure).toBe(bay.sideAngle)
        expect(endAngleOf(result), measure).toBe(endAngleOf(bay))
        expect(untouchedBy(result), measure).toEqual(untouchedBy(bay))
      }
    },
  )

  it.each(
    bays
      .filter(([name]) => name !== 'a box bay')
      .flatMap(([name, bay]) => faces.map((face): [string, Bay, Face] => [name, bay, face])),
  )('returns the angles for %s at the %s face for each side', (_name, bay, face) => {
    const [startSide, , endSide] = bayFaceMeasures(bay, HOST, face).facetLengths as [
      number,
      number,
      number,
    ]

    const start = bayFromFaceMeasure(bay, HOST, { face, measure: 'startSide', value: startSide })
    const end = bayFromFaceMeasure(bay, HOST, { face, measure: 'endSide', value: endSide })

    expect(start.sideAngle).toBeCloseTo(bay.sideAngle ?? 0, ANGLE_DIGITS)
    expect(endAngleOf(start)).toBeCloseTo(endAngleOf(bay) ?? 0, ANGLE_DIGITS)
    expect(end.sideAngle).toBeCloseTo(bay.sideAngle ?? 0, ANGLE_DIGITS)
    expect(endAngleOf(end)).toBeCloseTo(endAngleOf(bay) ?? 0, ANGLE_DIGITS)
  })
})
