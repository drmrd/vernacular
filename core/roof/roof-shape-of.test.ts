import { describe, expect, it } from 'vitest'
import { roofFormOf, roofShapeOf } from '../index'
import type { Roof, RoofProfile } from '../index'
import { pentagon, triangle } from './roof-form-test-support'
import { GABLE_KINDS, HIP_KINDS, SHED_KINDS, sampleRoof } from './roof-samples-test-support'
import {
  gambrelDeckRoof,
  gambrelRoof,
  mansardDeckRoof,
  mansardRoof,
  withoutProfile,
} from './two-plane-roof-samples-test-support'

const BREAK_HEIGHT_MM = 1500
const UPPER_PITCH = 0.5
const PROFILE: RoofProfile = { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: UPPER_PITCH }] }

/** A sample roof given a profile as a loaded file can hold one, without the rules of a new roof. */
function profiled(kinds: Parameters<typeof sampleRoof>[0]): Roof {
  return sampleRoof(kinds, { profile: PROFILE })
}

describe('roofShapeOf a roof with a profile', () => {
  it('reads a profile on edges that read as hip as a mansard', () => {
    expect(roofShapeOf(mansardRoof())).toBe('mansard')
    expect(roofShapeOf(profiled(HIP_KINDS))).toBe('mansard')
  })

  it('reads a profile on edges that read as gable as a gambrel', () => {
    expect(roofShapeOf(gambrelRoof())).toBe('gambrel')
    expect(roofShapeOf(profiled(GABLE_KINDS))).toBe('gambrel')
  })

  it('still reads a mansard whose upper plane is a deck as a mansard', () => {
    expect(roofShapeOf(mansardDeckRoof())).toBe('mansard')
  })

  it('still reads a gambrel whose upper plane is a deck as a gambrel', () => {
    expect(roofShapeOf(gambrelDeckRoof())).toBe('gambrel')
  })

  it('reads a profile on a porch roof, three eaves beside an abutting edge, as a mansard', () => {
    expect(roofShapeOf(profiled({ north: 'abutting' }))).toBe('mansard')
  })

  it('reads a profile on a gable roof between two abutting edges as a gambrel', () => {
    expect(roofShapeOf(profiled({ south: 'abutting', north: 'abutting' }))).toBe('gambrel')
  })

  it('reads a profile on an outline that is neither hip nor gable as mixed', () => {
    expect(roofShapeOf(profiled(SHED_KINDS))).toBe('mixed')
    expect(roofShapeOf(profiled({ east: 'gable' }))).toBe('mixed')
    expect(roofShapeOf(profiled({ south: 'gable', east: 'gable' }))).toBe('mixed')
  })

  it('reads the shape of the edges, not of the number of them', () => {
    const outline = pentagon()
    expect(roofShapeOf({ ...sampleRoof(HIP_KINDS), outline, profile: PROFILE })).toBe('mansard')
    expect(roofShapeOf({ ...sampleRoof(HIP_KINDS), outline: triangle(), profile: PROFILE })).toBe(
      'mansard',
    )
  })
})

describe('roofShapeOf a roof without a profile', () => {
  it.each([
    ['hip', HIP_KINDS],
    ['gable', GABLE_KINDS],
    ['shed', SHED_KINDS],
    ['mixed', { east: 'gable' }],
  ] as const)('is the form of its outline, %s', (form, kinds) => {
    const roof = sampleRoof(kinds)

    expect(roofShapeOf(roof)).toBe(form)
    expect(roofShapeOf(roof)).toBe(roofFormOf(roof.outline))
  })

  it('is the form of the outline of a mansard or gambrel with its profile taken off', () => {
    expect(roofShapeOf(withoutProfile(mansardRoof()))).toBe('hip')
    expect(roofShapeOf(withoutProfile(gambrelRoof()))).toBe('gable')
  })
})

describe('roofShapeOf a roof with one end that joins another roof', () => {
  const joinedWest: ReadonlySet<string> = new Set(['west'])

  it('reads a gable on the free end as a gable, and as a gambrel with a profile', () => {
    expect(roofShapeOf(sampleRoof({ east: 'gable' }), joinedWest)).toBe('gable')
    expect(roofShapeOf(profiled({ east: 'gable' }), joinedWest)).toBe('gambrel')
  })

  it('still reads four eaves with a profile as a mansard', () => {
    expect(roofShapeOf(profiled(HIP_KINDS), joinedWest)).toBe('mansard')
  })
})

describe('roofFormOf the outline of a roof with a profile', () => {
  it('is unchanged by the profile, so the edge-kind rules keep reading hip and gable', () => {
    expect(roofFormOf(mansardRoof().outline)).toBe('hip')
    expect(roofFormOf(gambrelRoof().outline)).toBe('gable')
  })
})
