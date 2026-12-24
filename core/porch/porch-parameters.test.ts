import { describe, expect, it } from 'vitest'
import { porchPlateHeight } from '../index'
import type { Porch, PorchParameters } from '../model/porch'
import {
  DEFAULT_PORCH_RAILING,
  DEFAULT_PORCH_ROOF,
  DEFAULT_PORCH_SUPPORTS,
  porchParametersOf,
  porchParametersWithout,
  type RemovablePorchParameter,
} from './porch-parameters'
import { checkedPorch } from './porch-rules'
import {
  SAMPLE_PORCH_CONTEXT,
  SAMPLE_PLATE_HEIGHT_MM,
  samplePorch,
} from './porch-samples-test-support'

const STARTING_COLUMN_WIDTH_MM = 150
const STARTING_SPACING_MM = 2400
const STARTING_PIER_WIDTH_MM = 300
const STARTING_RAILING_HEIGHT_MM = 900
const STARTING_PITCH = 0.2
const STARTING_OVERHANG_MM = 300

const EVERY_PARAMETER = [
  'deckDrop',
  'deckMaterial',
  'plateHeight',
  'railing',
  'roof',
  'supports',
  'wallTie',
]
const REMOVABLE: RemovablePorchParameter[] = ['plateHeight', 'supports', 'railing', 'roof']

function sortedKeys(parameters: PorchParameters): string[] {
  return Object.keys(parameters).sort()
}

/** The sample porch with the given parameters taken away. */
function withoutParameters(...keys: RemovablePorchParameter[]): Porch {
  const porch = samplePorch()
  for (const key of keys) delete porch[key]
  return porch
}

describe('the stored parameters of a porch', () => {
  it('gives the seven parameters of a porch that stores all of them', () => {
    const porch = samplePorch({ wallTie: 'ledger', deckMaterial: 'masonry' })

    const parameters = porchParametersOf(porch)

    expect(sortedKeys(parameters)).toEqual(EVERY_PARAMETER)
    expect(parameters).toEqual({
      deckDrop: porch.deckDrop,
      deckMaterial: 'masonry',
      plateHeight: porch.plateHeight,
      wallTie: 'ledger',
      supports: porch.supports,
      railing: porch.railing,
      roof: porch.roof,
    })
  })

  it('leaves no key for a parameter the porch does not store', () => {
    const porch = withoutParameters('plateHeight', 'supports', 'railing', 'roof')

    expect(sortedKeys(porchParametersOf(porch))).toEqual(['deckDrop'])
  })

  it('gives no key of the porch that is not a parameter', () => {
    const porch = samplePorch({ name: 'Front porch', wallTie: 'column', deckMaterial: 'masonry' })

    const keys = sortedKeys(porchParametersOf(porch))

    expect(keys).toEqual(EVERY_PARAMETER)
    for (const other of ['id', 'name', 'outline', 'steps', 'extensions']) {
      expect(keys).not.toContain(other)
    }
  })

  it('leaves out the named parameter and keeps the others', () => {
    const source = samplePorch({ wallTie: 'ledger', deckMaterial: 'masonry' })
    const all = porchParametersOf(source)

    for (const key of REMOVABLE) {
      const parameters = porchParametersWithout(source, key)

      expect(sortedKeys(parameters)).toEqual(EVERY_PARAMETER.filter((other) => other !== key))
      for (const kept of Object.keys(parameters) as (keyof PorchParameters)[]) {
        expect(parameters[kept]).toEqual(all[kept])
      }
    }
  })
})

describe('the starting parts of a porch', () => {
  it('starts supports as square columns 150 wide, 2400 apart, on no pier, with a pier width of 300', () => {
    expect(DEFAULT_PORCH_SUPPORTS).toEqual({
      shape: 'square',
      columnWidth: STARTING_COLUMN_WIDTH_MM,
      maximumSpacing: STARTING_SPACING_MM,
      pierHeight: 0,
      pierWidth: STARTING_PIER_WIDTH_MM,
    })
  })

  it('starts a railing 900 high', () => {
    expect(DEFAULT_PORCH_RAILING).toEqual({ height: STARTING_RAILING_HEIGHT_MM })
  })

  it('starts a roof at a pitch of 0.2 with an overhang of 300', () => {
    expect(DEFAULT_PORCH_ROOF).toEqual({ pitch: STARTING_PITCH, overhang: STARTING_OVERHANG_MM })
  })

  it('gives starting parts that the porch rules accept on the sample porch', () => {
    const bare = withoutParameters('supports', 'railing', 'roof')

    const turnedOn = {
      ...bare,
      supports: DEFAULT_PORCH_SUPPORTS,
      railing: DEFAULT_PORCH_RAILING,
      roof: DEFAULT_PORCH_ROOF,
    }

    expect(() => checkedPorch(turnedOn)).not.toThrow()
  })
})

describe('the plate height of a porch', () => {
  it('gives the stored plate height, else the ceiling height of the floor', () => {
    const { floor } = SAMPLE_PORCH_CONTEXT

    expect(porchPlateHeight(samplePorch(), floor)).toBe(SAMPLE_PLATE_HEIGHT_MM)
    expect(porchPlateHeight(withoutParameters('plateHeight'), floor)).toBe(
      floor.defaultCeilingHeight,
    )
  })
})
