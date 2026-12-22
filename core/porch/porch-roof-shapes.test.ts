import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { RoofProfile } from '../model/roof'
import { DEFAULT_PORCH_ROOF } from './porch-parameters'
import { porchRoofEdge } from './porch-roof'
import { porchOutlineForForm } from './porch-roof-form'
import { insideCornerPorch, wrapAroundPorch } from './porch-inside-corner-samples-test-support'
import {
  PORCH_MANSARD_BREAK_HEIGHT_MM,
  porchRoofFormChange,
  porchRoofShapeOf,
  porchRoofShapes,
} from '../index'
import { BOTH_WINDINGS, porchWithoutRoof, samplePorch } from './porch-samples-test-support'

const BREAK_HEIGHT_MM = 600
const DECK_PROFILE: RoofProfile = { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: 0 }] }
const SMALL_OVERHANG_MM = 40
const EDITED_BREAK_HEIGHT_MM = 900

function mansardSample(overrides: Partial<Porch> = {}): Porch {
  return samplePorch({ roof: { pitch: 3, overhang: 60, profile: DECK_PROFILE }, ...overrides })
}

function withSouthGable(porch: Porch): Porch {
  return { ...porch, outline: porchOutlineForForm(porch, 'gable') }
}

describe('porchRoofShapes', () => {
  it('offers Mansard right after Hip on a rectangle porch', () => {
    expect(porchRoofShapes(samplePorch())).toStrictEqual(['hip', 'mansard', 'gable', 'shed'])
  })

  it('offers Hip and Mansard only to a porch with inside corners', () => {
    expect(porchRoofShapes(insideCornerPorch())).toStrictEqual(['hip', 'mansard'])
  })

  it('offers no shape to a porch with no roof', () => {
    expect(porchRoofShapes(porchWithoutRoof())).toStrictEqual([])
  })
})

describe('porchRoofShapeOf', () => {
  it('reads a porch with a profile on hip edges as a mansard', () => {
    expect(porchRoofShapeOf(mansardSample())).toBe('mansard')
  })

  it('reads a porch with no profile as a hip', () => {
    expect(porchRoofShapeOf(samplePorch())).toBe('hip')
  })

  it('reads a porch with a profile and a gable side as mixed', () => {
    expect(porchRoofShapeOf(withSouthGable(mansardSample()))).toBe('mixed')
  })

  it('reads a wrap-around porch with a profile as a mansard', () => {
    const porch = wrapAroundPorch({ roof: { pitch: 3, overhang: 60, profile: DECK_PROFILE } })

    expect(porchRoofShapeOf(porch)).toBe('mansard')
  })
})

describe('porchRoofFormChange to Mansard', () => {
  it('has a break height of 600 millimeters', () => {
    expect(PORCH_MANSARD_BREAK_HEIGHT_MM).toBe(BREAK_HEIGHT_MM)
  })

  it.each([
    ['victorian', { pitch: 3, overhang: 60, pitchAbove: 0 }],
    ['interwar', { pitch: 2.5, overhang: 80, pitchAbove: 0.33 }],
    ['modern', { pitch: 2, overhang: 100, pitchAbove: 0.25 }],
  ])(
    'takes the pitches of the %s mansard preset, the porch break height, and an overhang within the beam',
    (period, { pitch, overhang, pitchAbove }) => {
      expect(porchRoofFormChange(samplePorch(), 'mansard', period).roof).toStrictEqual({
        pitch,
        overhang,
        profile: { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove }] },
      })
    },
  )

  it('keeps an overhang that is already smaller than the beam allows', () => {
    const porch = samplePorch({ roof: { pitch: 0.25, overhang: SMALL_OVERHANG_MM } })

    expect(porchRoofFormChange(porch, 'mansard', 'victorian').roof.overhang).toBe(SMALL_OVERHANG_MM)
  })

  it('resets the edited pitch, break height, and upper pitch of a mixed roof to the starting mansard', () => {
    const edited: RoofProfile = { breaks: [{ height: EDITED_BREAK_HEIGHT_MM, pitchAbove: 0.1 }] }
    const porch = withSouthGable(
      mansardSample({ roof: { pitch: 2.8, overhang: SMALL_OVERHANG_MM, profile: edited } }),
    )
    expect(porchRoofShapeOf(porch)).toBe('mixed')

    const { outline, roof } = porchRoofFormChange(porch, 'mansard', 'victorian')

    expect(roof).toStrictEqual({ pitch: 3, overhang: SMALL_OVERHANG_MM, profile: DECK_PROFILE })
    expect(porchRoofShapeOf({ ...porch, outline, roof })).toBe('mansard')
  })

  it('makes every open edge an eave and leaves the attached edge as it is', () => {
    const porch = withSouthGable(samplePorch())

    const { outline } = porchRoofFormChange(porch, 'mansard', 'victorian')

    for (const [index, edge] of outline.entries()) {
      if (edge.kind === 'open') expect(porchRoofEdge(edge).kind).toBe('eave')
      else expect(edge).toStrictEqual(porch.outline[index])
    }
  })
})

describe('porchRoofFormChange to a plain form', () => {
  it('drops the profile and takes the porch roof preset of the period', () => {
    const { roof } = porchRoofFormChange(mansardSample(), 'hip', 'victorian')

    expect(roof).toStrictEqual({ pitch: 0.25, overhang: 300 })
  })

  it('takes the default porch roof for a period with no porch roof preset', () => {
    const { roof } = porchRoofFormChange(mansardSample(), 'hip', 'postwar')

    expect(roof).toStrictEqual(DEFAULT_PORCH_ROOF)
  })

  it('leaves the roof of a porch with no profile as it is', () => {
    const { roof } = porchRoofFormChange(samplePorch(), 'gable', 'victorian')

    expect(roof).toStrictEqual(samplePorch().roof)
  })

  it('refuses a porch with no roof', () => {
    const porch = porchWithoutRoof()

    expect(() => porchRoofFormChange(porch, 'mansard', 'victorian')).toThrow(
      `Porch ${porch.id} has no roof to change the shape of`,
    )
  })
})

describe.each(BOTH_WINDINGS)('a porch stored %s', (_winding, stored) => {
  it('reads as the counterclockwise porch does', () => {
    expect(porchRoofShapeOf(stored(mansardSample()))).toBe(porchRoofShapeOf(mansardSample()))
    expect(porchRoofShapeOf(stored(samplePorch()))).toBe(porchRoofShapeOf(samplePorch()))
  })

  it('takes the same roof for a change of shape', () => {
    expect(porchRoofFormChange(stored(samplePorch()), 'mansard', 'victorian').roof).toStrictEqual(
      porchRoofFormChange(samplePorch(), 'mansard', 'victorian').roof,
    )
    expect(porchRoofFormChange(stored(mansardSample()), 'hip', 'victorian').roof).toStrictEqual(
      porchRoofFormChange(mansardSample(), 'hip', 'victorian').roof,
    )
  })
})
