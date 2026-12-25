import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from './bay-messages'
import { bayFromFaceMeasure } from './bay-from-face-measure'
import { checkBaySize } from './bay-rules'
import { HOUSE_WALL_THICKNESS_MM, houseWall, southBay } from './bay-house-test-support'
import { SKEWED_BOX, SKEWED_CANTED } from './bay-two-depths-face-test-support'

const HOST = HOUSE_WALL_THICKNESS_MM
const SQUARE_SIDE_DEGREES = 90
const HOST_WALL = houseWall('south', { x: 0, y: 0 }, { x: 8000, y: 0 })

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
  it('is refused as a short front for a front shorter than the difference of the depths', () => {
    const result = bayFromFaceMeasure(SKEWED_CANTED.bay, HOST, {
      face: 'outer',
      measure: 'front',
      value: 50,
    })

    expect(checkBaySize(result, HOST_WALL)).toBe(BAY_MESSAGES.frontTooShort)
  })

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

      expect(checkBaySize(result, HOST_WALL)).toBe(BAY_MESSAGES.depthTooSmall)
    },
  )
})
