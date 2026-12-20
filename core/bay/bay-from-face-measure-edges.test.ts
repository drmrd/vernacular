import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from './bay-messages'
import { bayFromFaceMeasure } from './bay-from-face-measure'
import { checkBaySize } from './bay-rules'
import { sampleBoxBay } from './bay-test-support'
import { HOUSE_WALL_THICKNESS_MM, houseWall, southBay } from './bay-house-test-support'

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

describe('a side typed on a box bay', () => {
  it('leaves the record as it was, since the sides of a box bay are square to the wall', () => {
    const box = sampleBoxBay({ side: 'negative' })

    const result = bayFromFaceMeasure(box, HOST, {
      face: 'outer',
      measure: 'startSide',
      value: 1000,
    })

    expect(result).toEqual(box)
  })
})
