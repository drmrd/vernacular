import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { type Arm, drawArms } from './mixed-junction-test-support'
import { uncoveredArea } from './wall-cover-test-support'

const WHOLE_BELOW_MM2 = 1
/** The third wall leaves at least this far from each of the other two. */
const CLEAR_DEGREES = 8
const FULL_TURN_DEGREES = 360
const SEED = 2026
const RUNS = 200

const mixedJunction: fc.Arbitrary<Arm[]> = fc
  .record({
    heading: fc.integer({ min: 0, max: FULL_TURN_DEGREES - 1 }),
    thick: fc.integer({ min: 200, max: 610 }),
    between: fc.integer({ min: 60, max: 150 }),
    thin: fc.integer({ min: 90, max: 150 }),
    third: fc.integer({ min: CLEAR_DEGREES, max: FULL_TURN_DEGREES - CLEAR_DEGREES }),
  })
  .filter(({ between, third }) => Math.abs(third - between) >= CLEAR_DEGREES)
  .map(({ heading, thick, between, thin, third }): Arm[] => [
    [thick, heading],
    [thick, heading + between],
    [thin, heading + third],
  ])

describe('a thinner wall at the corner of two walls of one thickness', () => {
  it('leaves all three walls whole, wherever it leaves', () => {
    fc.assert(
      fc.property(mixedJunction, (arms) => {
        const { walls, rings } = drawArms(arms)

        expect(uncoveredArea(walls, rings)).toBeLessThan(WHOLE_BELOW_MM2)
      }),
      { seed: SEED, numRuns: RUNS },
    )
  })
})
