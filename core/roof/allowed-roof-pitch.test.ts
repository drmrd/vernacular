import { describe, expect, it } from 'vitest'
import { allowedRoofPitch, checkedRoof, MAXIMUM_ROOF_PITCH } from './roof-rules'
import { sampleRoof } from './roof-samples-test-support'

const PAST_THE_STEEPEST = MAXIMUM_ROOF_PITCH + 0.01

describe('allowedRoofPitch', () => {
  it.each([0.001, 0.5, MAXIMUM_ROOF_PITCH])('gives a pitch of %s back', (pitch) => {
    expect(allowedRoofPitch(pitch)).toBe(pitch)
  })

  it.each([0, -0.5, PAST_THE_STEEPEST, Infinity, Number.NaN])('allows no pitch of %s', (pitch) => {
    expect(allowedRoofPitch(pitch)).toBeNull()
  })

  it('gives the steepest pitch for one that is past it by the rounding error alone', () => {
    expect(allowedRoofPitch(PAST_THE_STEEPEST, 0.02)).toBe(MAXIMUM_ROOF_PITCH)
    expect(allowedRoofPitch(PAST_THE_STEEPEST, 0.005)).toBeNull()
  })

  it('decides which pitch a roof may have', () => {
    expect(checkedRoof(sampleRoof({}, { pitch: MAXIMUM_ROOF_PITCH })).pitch).toBe(
      MAXIMUM_ROOF_PITCH,
    )
    expect(() => checkedRoof(sampleRoof({}, { pitch: PAST_THE_STEEPEST }))).toThrow(/pitch/)
  })
})
