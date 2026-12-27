import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from './bay-messages'
import { bayFromFaceMeasure } from './bay-from-face-measure'
import { checkBaySize } from './bay-rules'
import { HOUSE_WALL_THICKNESS_MM, houseWall, southBay } from './bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from './bay-test-support'
import { SHALLOWER_END_CANTED, SKEWED_BOX, SKEWED_CANTED } from './bay-two-depths-face-test-support'
import { expectStored } from './bay-typed-measure-test-support'

const HOST = HOUSE_WALL_THICKNESS_MM
const SQUARE_SIDE_DEGREES = 90
const HOST_WALL = houseWall('south', { x: 0, y: 0 }, { x: 8000, y: 0 })
const THICK_MM = 450
const THICK_HOST_WALL = { ...HOST_WALL, thickness: THICK_MM }
const THICKEST_MM = 600
const THICKEST_HOST_WALL = { ...HOST_WALL, thickness: THICKEST_MM }
const ONE_DEPTH_BOX = sampleBoxBay({ side: 'negative', depth: 600 })
const THIN_FACET_MM = 100
const THIN_BOX = sampleBoxBay({ side: 'negative', depth: 600, wallThickness: THIN_FACET_MM })
const THIN_CANTED = southBay({ wallThickness: THIN_FACET_MM })
/** A narrow canted bay whose two sides cross before the front at the sizes typed below. */
const CROSSING = southBay({ width: 1200, endSideAngle: 75, endDepth: 500 })

function startSideAngle(value: number): number | undefined {
  return bayFromFaceMeasure(southBay(), HOST, { face: 'outer', measure: 'startSide', value })
    .sideAngle
}

describe('a side typed that no side of the bay can have', () => {
  it.each([
    ['shorter than the depth of the bay', 300],
    ['of no length', 0],
  ])('reads a side %s as square to the wall', (_name, value) => {
    expect(startSideAngle(value)).toBe(SQUARE_SIDE_DEGREES)
  })

  it('reads a side of a length below zero as square to the wall, pointing the other way', () => {
    expect(startSideAngle(-5)).toBe(-SQUARE_SIDE_DEGREES)
  })

  it('gives an angle that the rules of the bay refuse, so the bay is not stored', () => {
    for (const value of [300, 0, -5]) {
      const bay = southBay({ sideAngle: startSideAngle(value) as number })

      expect(checkBaySize(bay, HOST_WALL), String(value)).toBe(BAY_MESSAGES.sideAngleOutOfRange)
    }
  })
})

describe('a measure typed on a bay with two depths that the bay cannot have', () => {
  it.each([SKEWED_CANTED, SHALLOWER_END_CANTED])(
    'is refused as a short front for a front shorter than the difference of the depths on $name',
    ({ bay }) => {
      const result = bayFromFaceMeasure(bay, HOST, { face: 'outer', measure: 'front', value: 50 })

      expect(checkBaySize(result, HOST_WALL)).toBe(BAY_MESSAGES.frontTooShort)
    },
  )

  it.each([
    { ...SKEWED_CANTED, value: -1200 },
    { ...SKEWED_BOX, value: -2000 },
  ])('is refused for a front length below zero on $name', ({ bay, value }) => {
    const result = bayFromFaceMeasure(bay, HOST, { face: 'outer', measure: 'front', value })

    expect(checkBaySize(result, HOST_WALL)).toBeDefined()
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY])(
    'gives a bay that the rules refuse for a side depth of %s, which never settles',
    (value) => {
      const result = bayFromFaceMeasure(SKEWED_BOX.bay, HOST, {
        face: 'outer',
        measure: 'startDepth',
        value,
      })

      expect(checkBaySize(result, HOST_WALL)).toBe(BAY_MESSAGES.rightSideTooShallow)
    },
  )
})

describe('a measure typed that makes the sides of a bay with two depths cross', () => {
  it.each([
    {
      size: 'a depth on a skewed canted bay',
      bay: SKEWED_CANTED.bay,
      measure: 'depth',
      value: 1303,
    },
    { size: 'a depth on a narrow bay', bay: CROSSING, measure: 'depth', value: 1018 },
    { size: 'a width on a narrow bay', bay: CROSSING, measure: 'width', value: 610 },
  ] as const)('is refused as a short front for $size', ({ bay, measure, value }) => {
    const result = bayFromFaceMeasure(bay, HOST, { face: 'inner', measure, value })

    expect(checkBaySize(result, HOST_WALL)).toBe(BAY_MESSAGES.frontTooShort)
  })

  // A bay of one depth, with walls 50 mm thinner than its host, reads its stored depth plus 25 mm
  // at the inner face and less 25 mm at the outer face.
  it.each([
    { face: 'inner', depth: 993, endDepth: 905.123 },
    { face: 'outer', depth: 1043, endDepth: 930.877 },
  ] as const)(
    'stores the depth readings asked for, moved as for one depth, at the $face face',
    ({ face, depth, endDepth }) => {
      const bay = { ...CROSSING, wallThickness: THIN_FACET_MM }

      const result = bayFromFaceMeasure(bay, HOST, { face, measure: 'depth', value: 1018 })

      expectStored(result, { width: 1200, depth, endDepth })
      expect(checkBaySize(result, HOST_WALL)).toBe(BAY_MESSAGES.frontTooShort)
    },
  )
})

describe('a front length below zero typed at the inner face of a bay on thick walls', () => {
  // The rules name the width of a bay before its front. The length applies at the centerlines, so
  // the bay 900 mm deep comes out 462 mm wide. The one 1200 mm deep stays 623 mm wide.
  it.each([
    { name: 'one depth', overrides: {}, value: -20, refusal: BAY_MESSAGES.widthTooSmall },
    {
      name: 'one depth that stays wide enough',
      overrides: { depth: 1200 },
      value: -20,
      refusal: BAY_MESSAGES.frontTooShort,
    },
    {
      name: 'two depths',
      overrides: { endDepth: 925 },
      value: -34,
      refusal: BAY_MESSAGES.widthTooSmall,
    },
  ])('is refused on a bay with $name', ({ overrides, value, refusal }) => {
    const bay = southBay({ width: 1200, depth: 900, sideAngle: 75, ...overrides })

    const result = bayFromFaceMeasure(bay, THICK_MM, { face: 'inner', measure: 'front', value })

    expect(checkBaySize(result, THICK_HOST_WALL)).toBe(refusal)
  })
})

describe('a front longer than the difference of the depths typed outside a box bay', () => {
  // The face reads a front of 1950.19 on a run of 1950, so its two depths differ by 27.08 mm. A
  // front of 1500 therefore runs 1499.76, which takes 450.24 mm off the stored width of 1800.
  it('stores the width that gives the front that run', () => {
    const typed = { face: 'outer', measure: 'front', value: 1500 } as const

    const result = bayFromFaceMeasure(SKEWED_BOX.bay, HOST, typed)

    expectStored(result, { width: 1349.755 })
    expect(checkBaySize(result, HOST_WALL)).toBeUndefined()
  })
})

// On walls this thick the front of a box bay is still 600 mm long at the centerlines when it has no
// length left at the inner face, so the rules see such a front only through the width.
describe('a front typed with no run along the wall at the inner face of a box bay', () => {
  it.each([
    { name: 'two depths, shorter than their difference', bay: SKEWED_BOX.bay, value: 10 },
    { name: 'one depth, of no length', bay: ONE_DEPTH_BOX, value: 0 },
  ])('is refused as too narrow a bay with $name', ({ bay, value }) => {
    const result = bayFromFaceMeasure(bay, THICKEST_MM, { face: 'inner', measure: 'front', value })

    expect(checkBaySize(result, THICKEST_HOST_WALL)).toBe(BAY_MESSAGES.widthTooSmall)
  })

  it.each([
    { value: 10, width: 0 },
    { value: -20, width: -20 },
  ])(
    'stores a width of $width for a front of $value on a box bay with two depths',
    ({ value, width }) => {
      const typed = { face: 'inner', measure: 'front', value } as const

      const result = bayFromFaceMeasure(SKEWED_BOX.bay, THICKEST_MM, typed)

      expectStored(result, { width })
    },
  )
})

// The rules measure the width at the centerlines, where a box bay on walls this thick can still be
// 600 mm wide when it has no width left at the inner face.
describe('a width of 0 or less typed at the inner face of a box bay on thick walls', () => {
  it.each([
    { name: '0 on a bay with two depths', bay: SKEWED_BOX.bay, thickness: THICKEST_MM, value: 0 },
    { name: '0 on a bay with one depth', bay: ONE_DEPTH_BOX, thickness: THICKEST_MM, value: 0 },
    { name: '-50 on a bay with one depth', bay: ONE_DEPTH_BOX, thickness: 700, value: -50 },
  ])(
    'is stored as typed and refused as too narrow a bay for $name',
    ({ bay, thickness, value }) => {
      const typed = { face: 'inner', measure: 'width', value } as const

      const result = bayFromFaceMeasure(bay, thickness, typed)

      expect(checkBaySize(result, { ...HOST_WALL, thickness })).toBe(BAY_MESSAGES.widthTooSmall)
      expectStored(result, { width: value })
    },
  )
})

describe('a width just above 0 typed at the inner face of a box bay on thick walls', () => {
  it('is stored as any other width, at the width the face shows plus the walls', () => {
    const typed = { face: 'inner', measure: 'width', value: 10 } as const

    const result = bayFromFaceMeasure(ONE_DEPTH_BOX, THICKEST_MM, typed)

    expectStored(result, { width: 610 })
    expect(checkBaySize(result, THICKEST_HOST_WALL)).toBeUndefined()
  })
})

/** The bays of these cases stand on the negative side of the wall, so their left side is its end. */
const REFUSAL_OF_DEPTH = {
  depth: BAY_MESSAGES.depthTooSmall,
  startDepth: BAY_MESSAGES.rightSideTooShallow,
  endDepth: BAY_MESSAGES.leftSideTooShallow,
}

// Where the walls of a bay differ much from its host wall, the depth at the centerlines can pass
// the rules although the face shows that the bay does not stand out from the house.
const NO_DEPTH_OUTSIDE = [
  { name: 'a depth of 0 on a box bay', bay: THIN_BOX, measure: 'depth', value: 0 },
  { name: 'a depth of -20 on a box bay', bay: THIN_BOX, measure: 'depth', value: -20 },
  { name: 'a start side depth of 0 on a box bay', bay: THIN_BOX, measure: 'startDepth', value: 0 },
  { name: 'an end side depth of -20 on a box bay', bay: THIN_BOX, measure: 'endDepth', value: -20 },
  { name: 'a depth of 0 on a canted bay', bay: THIN_CANTED, measure: 'depth', value: 0 },
  {
    name: 'an end side depth of 0 on a canted bay',
    bay: THIN_CANTED,
    measure: 'endDepth',
    value: 0,
  },
  {
    name: 'a depth of 0 on a bow',
    bay: sampleBowBay({ side: 'negative', wallThickness: THIN_FACET_MM }),
    measure: 'depth',
    value: 0,
  },
] as const

describe('a depth of 0 or less typed at a face of a bay', () => {
  it.each(NO_DEPTH_OUTSIDE)(
    'is stored as typed and refused as too shallow a bay for $name, on thin walls',
    ({ bay, measure, value }) => {
      const result = bayFromFaceMeasure(bay, THICK_MM, { face: 'outer', measure, value })

      expect(checkBaySize(result, THICK_HOST_WALL)).toBe(REFUSAL_OF_DEPTH[measure])
      expectStored(result, { [measure === 'endDepth' ? 'endDepth' : 'depth']: value })
    },
  )

  it('is stored as typed and refused inside a box bay on walls thicker than the host', () => {
    const bay = sampleBoxBay({ side: 'negative', depth: 600, wallThickness: THICKEST_MM })

    const result = bayFromFaceMeasure(bay, HOST, { face: 'inner', measure: 'depth', value: 0 })

    expect(checkBaySize(result, HOST_WALL)).toBe(BAY_MESSAGES.depthTooSmall)
    expectStored(result, { depth: 0 })
  })
})
