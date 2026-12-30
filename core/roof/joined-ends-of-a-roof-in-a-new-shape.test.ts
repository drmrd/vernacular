import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { hip, joinedSidesOf } from './ends-joining-another-roof-test-support'
import { mainRoof } from './joined-roof-samples-test-support'

/** A wing that ends just past the ridge of the main roof, where a plain gable would be hidden. */
const plainWing = (): Roof => hip('wing', [3000, -3000, 7000, 3500])

/** The wing with a steep lower slope, whose gable would rise above the main roof. */
const steepWing = (): Roof => ({
  ...plainWing(),
  pitch: 2,
  profile: { breaks: [{ height: 1200, pitchAbove: 0.3 }] },
})

describe('the joined ends of a roof that is about to change its shape', () => {
  it('are read for the roof as passed, with a profile that the stored roof does not have', () => {
    expect(joinedSidesOf(steepWing(), [mainRoof(), plainWing()])).toEqual(['north'])
  })

  it('are read for the roof as passed, without the profile of the stored roof', () => {
    expect(joinedSidesOf(plainWing(), [mainRoof(), steepWing()])).toEqual([])
  })
})
