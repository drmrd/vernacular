import { describe, expect, it } from 'vitest'
import { bayWithEqualSides } from '../index'
import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import { HOUSE_WALL_THICKNESS_MM as HOST, southBay } from './bay-house-test-support'
import { checkBaySize } from './bay-rules'
import { sampleBowBay, sampleBoxBay } from './bay-test-support'
import {
  SKEWED_BOX,
  THIN_SKEWED_BOX,
  UNEQUAL_ANGLE_CANTED,
} from './bay-two-depths-face-test-support'

const DIGITS = 2
const SIDES = ['start', 'end'] as const

function expectEqualSideReadings(bay: Bay, face: BayFace, hostThickness = HOST): void {
  const { sideDepths, facetLengths } = bayFaceMeasures(bay, hostThickness, face)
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

const THIN_WALL_MM = 100
const THICK_HOST_MM = 450
const THICKER_HOST_MM = 600
const HOST_WALL_ENDS = { start: { x: 0, y: 0 }, end: { x: 8000, y: 0 } }

const shallowCanted = southBay({ wallThickness: THIN_WALL_MM, depth: 160 })

/** Valid bays whose depth reads 0 or less outside, their host wall being far thicker than they. */
const SHALLOW_BAYS = [
  {
    name: 'a canted bay with equal sides',
    bay: shallowCanted,
    hostThickness: THICK_HOST_MM,
    reading: -15,
    angles: { start: 45, end: 45 },
  },
  {
    name: 'a canted bay with unequal angles',
    bay: { ...shallowCanted, endSideAngle: 60 },
    hostThickness: THICK_HOST_MM,
    reading: -15,
    angles: { start: 45, end: 60 },
  },
  {
    name: 'a box bay',
    bay: sampleBoxBay({ side: 'negative', wallThickness: THIN_WALL_MM, depth: 240 }),
    hostThickness: THICKER_HOST_MM,
    reading: -10,
    angles: { start: undefined, end: undefined },
  },
]

describe('giving one side of a shallow bay on a thick host wall to the other', () => {
  it.each(SHALLOW_BAYS.flatMap((row) => SIDES.map((side) => ({ ...row, side }))))(
    'keeps the stored depth of $name from the $side side, which reads $reading mm outside',
    ({ bay, hostThickness, reading, angles, side }) => {
      const hostWall = { ...HOST_WALL_ENDS, thickness: hostThickness }
      expect(checkBaySize(bay, hostWall)).toBeUndefined()
      expect(bayFaceMeasures(bay, hostThickness, 'outer').sideDepths[side]).toBeCloseTo(reading)

      const result = bayWithEqualSides(bay, hostThickness, { face: 'outer', side })

      expect(result).toEqual({ ...bay, sideAngle: angles[side], endSideAngle: undefined })
      expect(result).not.toHaveProperty('endSideAngle')
      expect(result).not.toHaveProperty('endDepth')
      expect(checkBaySize(result, hostWall)).toBeUndefined()
      expectEqualSideReadings(result, 'outer', hostThickness)
    },
  )
})

const shallowSkewedBox = {
  name: 'a box bay with two depths',
  bay: sampleBoxBay({ side: 'negative', wallThickness: THIN_WALL_MM, depth: 200, endDepth: 240 }),
}
const shallowSkewedCanted = {
  name: 'a canted bay with two depths and unequal angles',
  bay: southBay({ wallThickness: THIN_WALL_MM, depth: 160, endDepth: 200, endSideAngle: 60 }),
}

/**
 * The front turns parallel to the wall, so the stored depth moves a little to keep the reading of
 * the named side.
 */
const SHALLOW_TWO_DEPTHS = [
  { ...shallowSkewedBox, side: 'start', reading: -51.099, depth: 198.901, sideAngle: undefined },
  { ...shallowSkewedBox, side: 'end', reading: -8.877, depth: 241.123, sideAngle: undefined },
  { ...shallowSkewedCanted, side: 'start', reading: -90.388, depth: 159.612, sideAngle: 45 },
  { ...shallowSkewedCanted, side: 'end', reading: -49.454, depth: 200.546, sideAngle: 60 },
] as const

describe('giving one side of a shallow bay with two depths to the other', () => {
  it.each(SHALLOW_TWO_DEPTHS)(
    'gives both sides of $name the $side side, which reads $reading mm outside',
    ({ bay, side, reading, depth, sideAngle }) => {
      const hostWall = { ...HOST_WALL_ENDS, thickness: THICKER_HOST_MM }
      expect(checkBaySize(bay, hostWall)).toBeUndefined()
      expect(bayFaceMeasures(bay, THICKER_HOST_MM, 'outer').sideDepths[side]).toBeCloseTo(
        reading,
        DIGITS,
      )

      const result = bayWithEqualSides(bay, THICKER_HOST_MM, { face: 'outer', side })

      expect(result).toEqual({
        ...bay,
        depth: expect.closeTo(depth, DIGITS),
        sideAngle,
        endSideAngle: undefined,
        endDepth: undefined,
      })
      expect(result).not.toHaveProperty('endSideAngle')
      expect(result).not.toHaveProperty('endDepth')
      expect(checkBaySize(result, hostWall)).toBeUndefined()
      expectEqualSideReadings(result, 'outer', THICKER_HOST_MM)
      expect(bayFaceMeasures(result, THICKER_HOST_MM, 'outer').sideDepths[side]).toBeCloseTo(
        reading,
        DIGITS,
      )
    },
  )
})
