import { describe, expect, it } from 'vitest'
import { bayFaceMeasures } from './bay-face-measures'
import { bayFromFaceMeasure } from './bay-from-face-measure'
import { houseWall, southBay } from './bay-house-test-support'
import { BAY_MESSAGES } from './bay-messages'
import { checkBaySize } from './bay-rules'
import { expectStored } from './bay-typed-measure-test-support'

const DIGITS = 2
/** On walls this thick a side depth at the outer face moves by more than the stored depth does. */
const THICK_MM = 450
const THICK_HOST_WALL = {
  ...houseWall('south', { x: 0, y: 0 }, { x: 8000, y: 0 }),
  thickness: THICK_MM,
}

function typeStartDepth(endDepth: number, value: number) {
  const bay = southBay({ width: 1200, endSideAngle: 75, endDepth })
  return bayFromFaceMeasure(bay, THICK_MM, { face: 'outer', measure: 'startDepth', value })
}

describe('a side depth typed on a bay with two depths and thick walls', () => {
  it.each([
    {
      name: 'a bay that the rules refuse for its short front',
      endDepth: 650,
      value: 889,
      stored: { width: 1200, depth: 835.545, endDepth: 745.115 },
      endReading: 671.152,
      refusal: BAY_MESSAGES.frontTooShort,
    },
    {
      name: 'a bay that the rules accept',
      endDepth: 800,
      value: 659,
      stored: { width: 1200, depth: 694.578, endDepth: 818.499 },
      endReading: 903.601,
      refusal: undefined,
    },
  ])('reads the typed value and keeps the other depth reading, for $name', (row) => {
    const result = typeStartDepth(row.endDepth, row.value)

    expectStored(result, row.stored)
    const { sideDepths } = bayFaceMeasures(result, THICK_MM, 'outer')
    expect(sideDepths.start).toBeCloseTo(row.value, DIGITS)
    expect(sideDepths.end).toBeCloseTo(row.endReading, DIGITS)
    expect(checkBaySize(result, THICK_HOST_WALL)).toBe(row.refusal)
  })
})

describe('a depth typed for the whole of a bay with two depths and thick walls', () => {
  it('moves both depth readings by the same amount where each reading follows both depths', () => {
    const bay = southBay({ width: 1200, endSideAngle: 75, endDepth: 650 })

    const result = bayFromFaceMeasure(bay, THICK_MM, {
      face: 'inner',
      measure: 'depth',
      value: 723,
    })

    expectStored(result, { width: 1200, depth: 664.011, endDepth: 824.911 })
    const { sideDepths } = bayFaceMeasures(result, THICK_MM, 'inner')
    expect(sideDepths.start).toBeCloseTo(704.8, DIGITS)
    expect(sideDepths.end).toBeCloseTo(723, DIGITS)
    expect(checkBaySize(result, THICK_HOST_WALL)).toBeUndefined()
  })
})
