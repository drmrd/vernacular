import { describe, expect, it } from 'vitest'
import { MAXIMUM_GUTTER_WIDTH_MM, checkedRoof } from '../index'
import type { Roof, RoofGutter } from '../index'
import { sampleRoof } from './roof-samples-test-support'

const LARGEST_WIDTH_MM = 600
/** One millimeter under the 200 mm depth of the eave. */
const DEEPEST_WHOLE_MM = 199
const GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }
const EVERY_SIDE: readonly string[] = ['south', 'east', 'north', 'west']
const LAST_SIDE: readonly string[] = ['west']
const WIDTH_RULE = 'Gutter width must be above 0 and at most 600 mm'
const DEPTH_RULE = 'Gutter depth must be above 0 and below the 200 mm depth of the eave'
const EAVE_RULE = 'Only an eave can have a gutter'

function withGutterOn(
  roof: Roof,
  sides: readonly string[],
  change: Partial<RoofGutter> = {},
): Roof {
  const gutter: RoofGutter = { ...GUTTER, ...change }
  const outline = roof.outline.map((edge) => (sides.includes(edge.id) ? { ...edge, gutter } : edge))
  return { ...roof, outline }
}

/** A hip whose last eave alone holds the changed gutter. */
function gutteredOnOneEave(change: Partial<RoofGutter> = {}): Roof {
  return withGutterOn(sampleRoof(), LAST_SIDE, change)
}

describe('checkedRoof with a box gutter', () => {
  it.each([
    ['a width of 0', { width: 0 }],
    ['a negative width', { width: -1 }],
    ['a width over 600 mm', { width: LARGEST_WIDTH_MM + 1 }],
    ['a width of NaN', { width: NaN }],
  ])('refuses %s', (_name, change) => {
    expect(() => checkedRoof(gutteredOnOneEave(change))).toThrow(WIDTH_RULE)
  })

  it.each([
    ['a depth of 0', { depth: 0 }],
    ['a negative depth', { depth: -1 }],
    ['a depth as deep as the eave', { depth: DEEPEST_WHOLE_MM + 1 }],
    ['a depth below the soffit', { depth: 250 }],
    ['a depth of NaN', { depth: NaN }],
  ])('refuses %s', (_name, change) => {
    expect(() => checkedRoof(gutteredOnOneEave(change))).toThrow(DEPTH_RULE)
  })

  it('accepts a gutter up to 600 mm wide and shallower than the eave', () => {
    const accepted = [
      withGutterOn(sampleRoof(), EVERY_SIDE),
      gutteredOnOneEave(),
      gutteredOnOneEave({ width: LARGEST_WIDTH_MM }),
      gutteredOnOneEave({ depth: DEEPEST_WHOLE_MM }),
    ]

    expect(MAXIMUM_GUTTER_WIDTH_MM).toBe(LARGEST_WIDTH_MM)
    for (const roof of accepted) expect(checkedRoof(roof)).toEqual(roof)
  })

  it.each(['gable', 'abutting'] as const)('refuses a gutter on a %s edge', (kind) => {
    const roof = withGutterOn(sampleRoof({ west: kind }), LAST_SIDE)

    expect(() => checkedRoof(roof)).toThrow(EAVE_RULE)
  })
})
