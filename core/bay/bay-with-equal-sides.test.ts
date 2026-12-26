import { describe, expect, it } from 'vitest'
import { bayWithEqualSides } from '../index'
import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import { HOUSE_WALL_THICKNESS_MM as HOST, southBay } from './bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from './bay-test-support'
import {
  SKEWED_BOX,
  THIN_SKEWED_BOX,
  UNEQUAL_ANGLE_CANTED,
} from './bay-two-depths-face-test-support'

const DIGITS = 2
const SIDES = ['start', 'end'] as const

function expectEqualSideReadings(bay: Bay, face: BayFace): void {
  const { sideDepths, facetLengths } = bayFaceMeasures(bay, HOST, face)
  expect(sideDepths.end).toBeCloseTo(sideDepths.start, DIGITS)
  expect(facetLengths.at(-1)).toBeCloseTo(facetLengths[0] as number, DIGITS)
}

interface Row {
  name: string
  bay: Bay
  face: BayFace
  side: 'start' | 'end'
  /** The stored depth and side angle of the result. A box stores no angle. */
  depth: number
  sideAngle?: number
}

const unequalAnglesOneDepth = {
  name: 'a canted bay with unequal angles and one depth',
  bay: southBay({ endSideAngle: 60 }),
}
const storedEqualSides = {
  name: 'a canted bay that stores two equal sides',
  bay: southBay({ endSideAngle: 45, endDepth: 600 }),
}

const ROWS: Row[] = [
  { ...SKEWED_BOX, face: 'outer', side: 'start', depth: 598.966 },
  { ...SKEWED_BOX, face: 'outer', side: 'end', depth: 626.049 },
  { ...SKEWED_BOX, face: 'inner', side: 'start', depth: 601.034 },
  { ...SKEWED_BOX, face: 'inner', side: 'end', depth: 623.951 },
  { ...THIN_SKEWED_BOX, face: 'outer', side: 'start', depth: 599.31 },
  { ...UNEQUAL_ANGLE_CANTED, face: 'outer', side: 'start', depth: 597.81, sideAngle: 45 },
  { ...UNEQUAL_ANGLE_CANTED, face: 'outer', side: 'end', depth: 703.164, sideAngle: 60 },
  { ...unequalAnglesOneDepth, face: 'outer', side: 'end', depth: 600, sideAngle: 60 },
  { ...storedEqualSides, face: 'outer', side: 'end', depth: 600, sideAngle: 45 },
]

describe('giving one side of a bay the angle and the depth of the other', () => {
  it.each(ROWS)(
    'gives both sides of $name the $side side as read at the $face face',
    ({ bay, face, side, depth, sideAngle }) => {
      const given = structuredClone(bay)

      const result = bayWithEqualSides(bay, HOST, { face, side })

      // The whole record, so the width and everything but the two sides stay as they were.
      expect(result).toEqual({
        ...given,
        depth: expect.closeTo(depth, DIGITS),
        sideAngle,
        endSideAngle: undefined,
        endDepth: undefined,
      })
      expect(result).not.toHaveProperty('endSideAngle')
      expect(result).not.toHaveProperty('endDepth')
      expectEqualSideReadings(result, face)
      expect(bayFaceMeasures(result, HOST, face).sideDepths[side]).toBeCloseTo(
        bayFaceMeasures(given, HOST, face).sideDepths[side],
        DIGITS,
      )
      expect(bay).toEqual(given)
    },
  )

  it.each([
    { name: 'a canted bay with equal sides', bay: southBay() },
    { name: 'a box bay with one depth', bay: sampleBoxBay({ side: 'negative' }) },
    { name: 'a bow window', bay: sampleBowBay({ side: 'negative' }) },
    {
      name: 'a bow window that carries a second depth',
      bay: sampleBowBay({ side: 'negative', endDepth: 900 }),
    },
  ])('leaves $name as it was from either side', ({ bay }) => {
    for (const side of SIDES) {
      const result = bayWithEqualSides(bay, HOST, { face: 'outer', side })

      expect(result).toEqual(bay)
      expectEqualSideReadings(result, 'outer')
    }
  })
})
