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
})
