import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { bayFaceMeasures } from './bay-face-measures'
import { sideAngles } from './bay-facets'
import { bayFromFaceMeasure } from './bay-from-face-measure'
import { HOUSE_WALL_THICKNESS_MM, southBay } from './bay-house-test-support'

const HOST = HOUSE_WALL_THICKNESS_MM
const TYPED_DEGREES = 45
const TYPED_SIDE_MM = 700

/** A file can hold a canted bay with no side angle. Both its sides are drawn square to the wall. */
function bayWithNoSideAngle(): Bay {
  const { sideAngle, ...bay } = southBay()
  void sideAngle
  return bay
}

describe('a measure typed for one side of a canted bay that stores no side angle', () => {
  it.each([
    { measure: 'startAngle', angles: { start: TYPED_DEGREES, end: 90 } },
    { measure: 'endAngle', angles: { start: 90, end: TYPED_DEGREES } },
  ] as const)(
    'stores the angle typed as $measure and keeps the other side square',
    ({ measure, angles }) => {
      const typed = { face: 'outer', measure, value: TYPED_DEGREES } as const

      expect(sideAngles(bayFromFaceMeasure(bayWithNoSideAngle(), HOST, typed))).toEqual(angles)
    },
  )

  it.each([
    { measure: 'startSide', facet: 0, otherSide: 'end' },
    { measure: 'endSide', facet: 2, otherSide: 'start' },
  ] as const)(
    'reads the length typed as $measure and keeps the other side square',
    ({ measure, facet, otherSide }) => {
      const typed = { face: 'outer', measure, value: TYPED_SIDE_MM } as const

      const result = bayFromFaceMeasure(bayWithNoSideAngle(), HOST, typed)

      expect(sideAngles(result)?.[otherSide]).toBe(90)
      expect(bayFaceMeasures(result, HOST, 'outer').facetLengths[facet]).toBeCloseTo(
        TYPED_SIDE_MM,
        2,
      )
    },
  )
})
