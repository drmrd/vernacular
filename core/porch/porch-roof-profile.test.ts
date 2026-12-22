import { describe, expect, it } from 'vitest'
import type { RoofProfile } from '../model/roof'
import { insideCornerPorch } from './porch-inside-corner-samples-test-support'
import { porchRoof } from './porch-roof'
import { porchRoofBodies } from './porch-roof-bodies'
import { checkedPorch } from './porch-rules'
import { samplePorch } from './porch-samples-test-support'

const LOWER_PITCH = 3
const OVERHANG_MM = 60
const DECK_PROFILE: RoofProfile = { breaks: [{ height: 600, pitchAbove: 0 }] }
const UPPER_PROFILE: RoofProfile = { breaks: [{ height: 450, pitchAbove: 0.25 }] }
const UPPER_PITCH_ABOVE_THE_LOWER_ONE: RoofProfile = {
  breaks: [{ height: 600, pitchAbove: 0.5 }],
}

describe('the roof bodies of a porch roof with a profile', () => {
  it('gives the one roof body of a convex porch the profile of the porch roof', () => {
    const porch = samplePorch({
      roof: { pitch: LOWER_PITCH, overhang: OVERHANG_MM, profile: DECK_PROFILE },
    })

    expect(porchRoof(porch)?.profile).toStrictEqual(DECK_PROFILE)
  })

  it('gives every roof body of a porch with an inside corner the profile of the porch roof', () => {
    const porch = insideCornerPorch({
      roof: { pitch: LOWER_PITCH, overhang: OVERHANG_MM, profile: UPPER_PROFILE },
    })

    const bodies = porchRoofBodies(porch)

    expect(bodies.length).toBeGreaterThan(1)
    for (const body of bodies) expect(body.profile).toStrictEqual(UPPER_PROFILE)
  })

  it('gives a porch roof with no profile a roof body with no profile key', () => {
    expect(porchRoof(samplePorch())).not.toHaveProperty('profile')
  })

  it('refuses a porch whose upper pitch is not below its pitch, with the sentence of the roof rules', () => {
    const porch = samplePorch({
      roof: { pitch: 0.25, overhang: 300, profile: UPPER_PITCH_ABOVE_THE_LOWER_ONE },
    })

    expect(() => checkedPorch(porch)).toThrow('Upper pitch must be at least 0 and below Pitch')
  })
})
