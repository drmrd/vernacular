import { describe, expect, it } from 'vitest'
import { checkedRoof } from '../roof/roof-rules'
import { sampleRoof } from '../roof/roof-samples-test-support'
import { builtinPeriods } from './periods'
import { ROOF_PRESET_REGISTRY_VERSION, builtinRoofPresets, roofPresetFor } from './roof-presets'

const STARTING_VALUES: [string, { pitch: number; overhang: number }][] = [
  ['colonial', { pitch: 0.75, overhang: 150 }],
  ['early-republic', { pitch: 0.75, overhang: 150 }],
  ['antebellum', { pitch: 0.5, overhang: 300 }],
  ['victorian', { pitch: 0.75, overhang: 400 }],
  ['edwardian', { pitch: 0.75, overhang: 400 }],
  ['interwar', { pitch: 0.4, overhang: 600 }],
  ['postwar', { pitch: 0.33, overhang: 500 }],
  ['contemporary', { pitch: 0.5, overhang: 300 }],
  ['unknown', { pitch: 0.5, overhang: 300 }],
]

describe('roof presets', () => {
  it.each(STARTING_VALUES)(
    'starts a %s roof at its period pitch and overhang',
    (period, expected) => {
      const preset = roofPresetFor(period)
      expect(preset.pitch).toBe(expected.pitch)
      expect(preset.overhang).toBe(expected.overhang)
    },
  )

  it('has an entry for every period of the period registry', () => {
    expect(Object.keys(builtinRoofPresets.entries).sort()).toEqual(
      Object.keys(builtinPeriods.entries).sort(),
    )
    expect(builtinRoofPresets.version).toBe(ROOF_PRESET_REGISTRY_VERSION)
  })

  it.each(['constructor', 'toString', 'hasOwnProperty', '__proto__'])(
    'gives the inherited object member %s the values of the unknown period',
    (id) => {
      expect(roofPresetFor(id)).toEqual(roofPresetFor('unknown'))
    },
  )

  it('gives an id that is in no registry the values of the unknown period', () => {
    expect(roofPresetFor('not-a-period')).toEqual(roofPresetFor('unknown'))
  })

  it('keeps every preset within the pitch and overhang rules of a roof', () => {
    for (const id of Object.keys(builtinRoofPresets.entries)) {
      const { pitch, overhang } = roofPresetFor(id)
      expect(() => checkedRoof(sampleRoof({}, { pitch, overhang }))).not.toThrow()
    }
  })
})
