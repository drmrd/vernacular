import { describe, expect, it } from 'vitest'
import * as core from '../index'
import type { Porch } from '../model/porch'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from './porch-gutter-samples-test-support'
import { entryBayPorch } from './porch-inside-corner-samples-test-support'
import { porchGutterFit } from './porch-gutters'
import { porchWithoutRoof, samplePorch } from './porch-samples-test-support'

const PITCH = 0.25
const NARROW_OVERHANG_MM = 100
const SECOND_FRONT_EDGE = 'front-east'

function gutteredOnTheSouth(porch: Porch): Porch {
  return withPorchGutters(porch, { south: PORCH_GUTTER })
}

function withOverhang(overhang: number): Porch {
  return gutteredOnTheSouth(samplePorch({ roof: { pitch: PITCH, overhang } }))
}

describe('how the box gutters of a porch fit its overhang', () => {
  it('is exported from the core entry point', () => {
    expect(porchGutterFit).toBeTypeOf('function')
    expect(core.porchGutterFit).toBe(porchGutterFit)
  })

  it.each([
    { label: 'a porch with no gutter', porch: samplePorch(), fit: 'none' },
    {
      label: 'a porch whose roof is off',
      porch: gutteredOnTheSouth(porchWithoutRoof()),
      fit: 'none',
    },
    {
      label: 'a gutter stored only on an attached edge that says it is an eave',
      porch: withStoredValues(samplePorch(), ['north'], { roofEdge: 'eave', gutter: PORCH_GUTTER }),
      fit: 'none',
    },
    {
      label: 'a gutter stored only on the second edge of a side that two edges share',
      porch: withPorchGutters(entryBayPorch(), { [SECOND_FRONT_EDGE]: PORCH_GUTTER }),
      fit: 'none',
    },
    { label: 'a porch with no overhang', porch: withOverhang(0), fit: 'no-overhang' },
    {
      label: 'an overhang narrower than the gutter',
      porch: withOverhang(NARROW_OVERHANG_MM),
      fit: 'narrowed',
    },
    {
      label: 'the sample porch with a gutter',
      porch: gutteredOnTheSouth(samplePorch()),
      fit: 'fits',
    },
  ])('says $fit for $label', ({ porch, fit }) => {
    expect(porchGutterFit(porch)).toBe(fit)
  })
})
