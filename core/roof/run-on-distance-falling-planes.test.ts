import { describe, expect, it } from 'vitest'
import { porchRoof } from '../porch/porch-roof'
import {
  joinedSamplePorch,
  mainRoof,
  SAMPLE_CEILING_HEIGHT_MM,
  sampleFloor,
} from './joined-roof-samples-test-support'
import { roofBody, type RoofBody } from './roof-body'
import { runOnDistance, runOnDistanceUpFacingSlopes } from './run-on-distance'
import type { Roof } from '../model/roof'

const FLOOR = sampleFloor('ground', 0)
const STEEP_PORCH_PITCH = 0.6

function bodyOf(roof: Roof | undefined): RoofBody {
  if (roof === undefined) throw new Error('expected a roof')
  return roofBody(roof, FLOOR)
}

describe('runOnDistance', () => {
  it('counts the planes of the other roof that fall away from the edge, which the up-facing count leaves out', () => {
    const house = bodyOf(mainRoof())
    const steepPorch = bodyOf(
      porchRoof(
        joinedSamplePorch({
          plateHeight: SAMPLE_CEILING_HEIGHT_MM,
          roof: { pitch: STEEP_PORCH_PITCH, overhang: 300 },
        }),
      ),
    )

    expect(runOnDistance(steepPorch, 'north', house)).toBeGreaterThan(
      runOnDistanceUpFacingSlopes(steepPorch, 'north', house),
    )
  })
})
