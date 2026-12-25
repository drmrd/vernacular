import { describe, expect, it } from 'vitest'
import { edgeKindsForForm, roofFormOf, roofFormsFor } from '../index'
import type { RoofEdgeKind, RoofForm } from '../index'
import { kindsRecord, pentagon, withKinds } from './roof-form-test-support'
import { GABLE_KINDS, HIP_KINDS, sampleRoof, type SampleSide } from './roof-samples-test-support'

const HIP = kindsRecord('eave', 'eave', 'eave', 'eave')
const EAST_GABLE = kindsRecord('eave', 'gable', 'eave', 'eave')
const NORTH_GABLE = kindsRecord('eave', 'eave', 'gable', 'eave')

function joined(...sides: SampleSide[]): ReadonlySet<string> {
  return new Set(sides)
}

/** The kinds the gable form gives the 10 m by 6 m sample, whose ends by its spans are east and west. */
function gableKindsWith(
  joinedSides: SampleSide[],
  stored: Partial<Record<SampleSide, RoofEdgeKind>> = {},
): Record<string, RoofEdgeKind> {
  return edgeKindsForForm(sampleRoof(stored).outline, 'gable', joined(...joinedSides))
}

describe('the gable form of a roof with a joined end', () => {
  it.each<[string, Partial<Record<SampleSide, RoofEdgeKind>>]>([
    ['a hip', HIP_KINDS],
    ['a roof with a gable on the joined end', GABLE_KINDS],
  ])('gables only the free end of %s', (_case, stored) => {
    expect(gableKindsWith(['west'], stored)).toEqual(EAST_GABLE)
  })

  it.each<[SampleSide, Record<string, RoofEdgeKind>]>([
    ['south', NORTH_GABLE],
    ['north', kindsRecord('gable', 'eave', 'eave', 'eave')],
  ])(
    'takes the %s side and its opposite as the ends, though they are the longer pair',
    (side, kinds) => {
      const set = gableKindsWith([side])

      expect(set).toEqual(kinds)
      expect(roofFormOf(withKinds(sampleRoof().outline, set), joined(side))).toBe('gable')
    },
  )

  it('lets the spans choose the ends when both sides of one pair are joined', () => {
    expect(gableKindsWith(['south', 'north'])).toEqual(GABLE_KINDS)
    expect(gableKindsWith(['east', 'west'])).toEqual(HIP)
  })

  it('lets the spans choose the ends when each pair has one joined side', () => {
    expect(gableKindsWith(['south', 'west'])).toEqual(EAST_GABLE)
  })

  it('takes the pair with one joined side when both sides of the other pair are joined', () => {
    expect(gableKindsWith(['east', 'west', 'south'])).toEqual(NORTH_GABLE)
  })
})

describe('the gable form of a roof with a joined end and an abutting edge', () => {
  const westAbuts = kindsRecord('eave', 'gable', 'eave', 'abutting')

  it.each<[string, SampleSide, Record<string, RoofEdgeKind>]>([
    ['the abutting edge abutting when it is joined', 'west', westAbuts],
    ['the only pair of eaves when a side of it is joined', 'south', westAbuts],
    [
      'a joined end opposite the abutting edge an eave',
      'east',
      kindsRecord('eave', 'eave', 'eave', 'abutting'),
    ],
  ])('keeps %s', (_case, side, kinds) => {
    expect(gableKindsWith([side], { west: 'abutting' })).toEqual(kinds)
  })
})

describe('the other forms of a roof with a joined end', () => {
  it.each<[string, SampleSide[]]>([
    ['none', []],
    ['the south side', ['south']],
    ['the west end', ['west']],
    ['every side', ['south', 'east', 'north', 'west']],
  ])('are set the same with %s joined', (_case, sides) => {
    const { outline } = sampleRoof()

    expect(edgeKindsForForm(outline, 'hip', joined(...sides))).toEqual(HIP)
    expect(edgeKindsForForm(outline, 'shed', joined(...sides))).toEqual(
      kindsRecord('eave', 'gable', 'gable', 'gable'),
    )
  })
})

describe('roofFormOf an outline with joined ends', () => {
  const oneGable = sampleRoof({ east: 'gable' }).outline

  it('reads a gable whose opposite eave is joined as a gable', () => {
    expect(roofFormOf(oneGable, joined('west'))).toBe('gable')
  })

  it.each<[string, SampleSide[]]>([
    ['no side', []],
    ['only a side of the other pair', ['north']],
    ['only the gable itself', ['east']],
  ])('reads one gable as mixed with %s joined', (_case, sides) => {
    expect(roofFormOf(oneGable, joined(...sides))).toBe('mixed')
  })

  it.each<[string, SampleSide[]]>([
    ['the south side', ['south']],
    ['the west end', ['west']],
    ['both ends', ['east', 'west']],
  ])('reads two gables as gable and four eaves as hip with %s joined', (_case, sides) => {
    expect(roofFormOf(sampleRoof(GABLE_KINDS).outline, joined(...sides))).toBe('gable')
    expect(roofFormOf(sampleRoof(HIP_KINDS).outline, joined(...sides))).toBe('hip')
  })

  it('reads two neighboring gables as mixed when the side opposite one of them is joined', () => {
    const { outline } = sampleRoof({ south: 'gable', east: 'gable' })

    expect(roofFormOf(outline, joined('west'))).toBe('mixed')
  })

  it('reads five sides with three eaves as mixed when a joined one is two places from a gable', () => {
    const outline = withKinds(pentagon(), { c: 'gable', e: 'gable' })

    expect(roofFormOf(outline, new Set(['a']))).toBe('mixed')
  })
})

describe('roofFormsFor an outline with joined ends', () => {
  it.each<{
    name: string
    sides: SampleSide[]
    stored: Partial<Record<SampleSide, RoofEdgeKind>>
    forms: RoofForm[]
  }>([
    { name: 'one end joined', sides: ['west'], stored: {}, forms: ['hip', 'gable', 'shed'] },
    { name: 'both ends joined', sides: ['east', 'west'], stored: {}, forms: ['hip', 'shed'] },
    {
      name: 'an end joined and the other abutting',
      sides: ['east'],
      stored: { west: 'abutting' },
      forms: ['hip', 'shed'],
    },
  ])('offers the forms that read back with $name', ({ sides, stored, forms }) => {
    expect(roofFormsFor(sampleRoof(stored).outline, joined(...sides))).toEqual(forms)
  })
})
