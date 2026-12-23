import { describe, expect, it } from 'vitest'
import { roofGutterFit, type Roof, type RoofGutter, type RoofGutterFit } from '../index'
import {
  HOUSE_GUTTER,
  gutteredHipRoof,
  hipRoofWithGutters,
  withoutGutter,
} from './roof-gutter-samples-test-support'

/** A west gable that still stores a 200 mm gutter, and the gutters of the eaves. */
function gutterLeftOnGable(eaveGutters: { south?: RoofGutter }, overhang: number): Roof {
  const roof = hipRoofWithGutters({ ...eaveGutters, west: HOUSE_GUTTER }, { overhang })
  const outline = roof.outline.map((edge) =>
    edge.id === 'west' ? { ...edge, kind: 'gable' as const } : edge,
  )
  return { ...roof, outline }
}

const NARROW_GUTTER: RoofGutter = { ...HOUSE_GUTTER, width: 150 }

/** A 200 mm gutter to the south and a 150 mm one to the east. */
function twoWidths(overhang: number): Roof {
  const gutters = { south: HOUSE_GUTTER, east: NARROW_GUTTER }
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
  {
    label: 'a gutter left on a gable alone and no overhang',
    roof: gutterLeftOnGable({}, 0),
    fit: 'none',
  },
  {
    label: 'an overhang below the width of a gutter left on a gable only',
    roof: gutterLeftOnGable({ south: NARROW_GUTTER }, 175),
    fit: 'fits',
  },
]

describe('roofGutterFit', () => {
  it.each(CASES)('reads $label as $fit', ({ roof, fit }) => {
    expect(roofGutterFit(roof)).toBe(fit)
  })
})
