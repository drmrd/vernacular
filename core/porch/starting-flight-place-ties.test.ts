import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import { startingFlightPlace } from './new-porch-steps'
import { samplePorch, storedFrom } from './porch-samples-test-support'
import { outlineWithSouthLength } from './porch-steps-test-support'

const EAST_LENGTH_MM = 2400
const SAMPLE_SOUTH_LENGTH_MM = 6000

/** The sample porch with no flight, stored from its east edge, and a south edge this long. */
function porchStoredFromTheEastEdge(southLength: number): Porch {
  const porch = samplePorch({ steps: [] })
  return storedFrom({ ...porch, outline: outlineWithSouthLength(porch, southLength) }, 1)
}

describe('the starting place when a later edge is the longest', () => {
  it('is on the later edge when it is longer than every earlier one', () => {
    const porch = porchStoredFromTheEastEdge(SAMPLE_SOUTH_LENGTH_MM)

    expect(startingFlightPlace(porch)).toEqual({
      edgeId: 'south',
      position: SAMPLE_SOUTH_LENGTH_MM / 2,
    })
  })

  it('stays on the earlier edge when a later one is longer by only the length tolerance', () => {
    const porch = porchStoredFromTheEastEdge(EAST_LENGTH_MM + LENGTH_TOLERANCE_MM)

    expect(startingFlightPlace(porch)).toEqual({ edgeId: 'east', position: EAST_LENGTH_MM / 2 })
  })

  it('moves to the later edge when it is longer by more than the length tolerance', () => {
    const southLength = EAST_LENGTH_MM + 2 * LENGTH_TOLERANCE_MM
    const porch = porchStoredFromTheEastEdge(southLength)

    expect(startingFlightPlace(porch)).toEqual({ edgeId: 'south', position: southLength / 2 })
  })
})
