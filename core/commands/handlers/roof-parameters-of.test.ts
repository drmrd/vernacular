import { describe, expect, it } from 'vitest'
import { sampleRoof, sampleRoofWithoutPlateHeight } from '../../roof/roof-samples-test-support'
import { roofParametersOf, roofParametersWithoutPlateHeight } from './roof-commands'

describe('roofParametersOf', () => {
  it('returns exactly the four roof parameters of a roof with a plate height', () => {
    const roof = sampleRoof()

    expect(roofParametersOf(roof)).toStrictEqual({
      pitch: roof.pitch,
      overhang: roof.overhang,
      rakeOverhang: roof.rakeOverhang,
      plateHeight: roof.plateHeight,
    })
  })

  it('leaves out the plate height key of a roof with no plate height', () => {
    const roof = sampleRoofWithoutPlateHeight()

    const parameters = roofParametersOf(roof)

    expect(parameters).toStrictEqual({
      pitch: roof.pitch,
      overhang: roof.overhang,
      rakeOverhang: roof.rakeOverhang,
    })
    expect('plateHeight' in parameters).toBe(false)
  })
})

describe('roofParametersWithoutPlateHeight', () => {
  it('returns exactly the pitch and the two overhangs of a roof with a plate height', () => {
    const roof = sampleRoof()

    const parameters = roofParametersWithoutPlateHeight(roof)

    expect(parameters).toStrictEqual({
      pitch: roof.pitch,
      overhang: roof.overhang,
      rakeOverhang: roof.rakeOverhang,
    })
    expect('plateHeight' in parameters).toBe(false)
  })

  it('keeps the break profile as a copy, so a mansard stays one when it follows the wall height', () => {
    const profile = { breaks: [{ height: 1200, pitchAbove: 0.2 }] }

    const parameters = roofParametersWithoutPlateHeight({ ...sampleRoof(), profile })

    expect(parameters.profile).toStrictEqual(profile)
    expect(parameters.profile).not.toBe(profile)
    expect(parameters.profile?.breaks[0]).not.toBe(profile.breaks[0])
    expect('plateHeight' in parameters).toBe(false)
  })
})
