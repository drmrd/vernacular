import { describe, expect, it } from 'vitest'
import { roofGutterFit, type Roof, type RoofGutterFit } from '../index'
import {
  HOUSE_GUTTER,
  gutteredHipRoof,
  hipRoofWithGutters,
  withoutGutter,
} from './roof-gutter-samples-test-support'

/** A 200 mm gutter to the south and a 150 mm one to the east. */
function twoWidths(overhang: number): Roof {
  const gutters = { south: HOUSE_GUTTER, east: { ...HOUSE_GUTTER, width: 150 } }
  return hipRoofWithGutters(gutters, { overhang })
}

const CASES: { label: string; roof: Roof; fit: RoofGutterFit }[] = [
  { label: 'no gutter', roof: withoutGutter(gutteredHipRoof()), fit: 'none' },
  {
    label: 'no gutter and no overhang',
    roof: withoutGutter(gutteredHipRoof({ overhang: 0 })),
    fit: 'none',
  },
  { label: 'a gutter and no overhang', roof: gutteredHipRoof({ overhang: 0 }), fit: 'no-overhang' },
  {
    label: 'an overhang below the gutter width',
    roof: gutteredHipRoof({ overhang: 199 }),
    fit: 'narrowed',
  },
  {
    label: 'an overhang as wide as the gutter',
    roof: gutteredHipRoof({ overhang: 200 }),
    fit: 'fits',
  },
  {
    label: 'an overhang wider than the gutter',
    roof: gutteredHipRoof({ overhang: 400 }),
    fit: 'fits',
  },
  { label: 'an overhang below one of two widths', roof: twoWidths(175), fit: 'narrowed' },
  { label: 'an overhang that holds both widths', roof: twoWidths(200), fit: 'fits' },
]

describe('roofGutterFit', () => {
  it.each(CASES)('reads $label as $fit', ({ roof, fit }) => {
    expect(roofGutterFit(roof)).toBe(fit)
  })
})
