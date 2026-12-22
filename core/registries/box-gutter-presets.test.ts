import { describe, expect, it } from 'vitest'
import {
  BOX_GUTTER_PRESET_REGISTRY_VERSION,
  boxGutterPresetFor,
  builtinBoxGutterPresets,
  checkedRoof,
} from '../index'
import type { BoxGutter, GutterLiner } from '../index'
import { sampleRoof } from '../roof/roof-samples-test-support'
import { builtinPeriods } from './periods'

interface StartingValues {
  width: number
  depth: number
  liner: GutterLiner
}

/** Width by depth in millimeters and the liner, from the table of ADR-0291. */
const STARTING_VALUES: [string, StartingValues][] = [
  ['colonial', { width: 75, depth: 40, liner: 'lead' }],
  ['early-republic', { width: 75, depth: 40, liner: 'lead' }],
  ['antebellum', { width: 150, depth: 100, liner: 'terne' }],
  ['victorian', { width: 200, depth: 125, liner: 'terne' }],
  ['edwardian', { width: 200, depth: 125, liner: 'terne' }],
  ['interwar', { width: 175, depth: 125, liner: 'terne' }],
  ['postwar', { width: 150, depth: 100, liner: 'epdm' }],
  ['contemporary', { width: 150, depth: 100, liner: 'epdm' }],
  ['unknown', { width: 150, depth: 100, liner: 'epdm' }],
]

describe('box gutter presets', () => {
  it.each(STARTING_VALUES)(
    'gives the %s period its starting gutter width, depth, and liner',
    (period, expected) => {
      const { width, depth, liner } = boxGutterPresetFor(period)
      expect({ width, depth, liner }).toEqual(expected)
    },
  )

  it('has an entry for every period of the period registry', () => {
    expect(BOX_GUTTER_PRESET_REGISTRY_VERSION).toBe(1)
    expect(builtinBoxGutterPresets.version).toBe(BOX_GUTTER_PRESET_REGISTRY_VERSION)
    expect(Object.keys(builtinBoxGutterPresets.entries).sort()).toEqual(
      Object.keys(builtinPeriods.entries).sort(),
    )
  })

  it.each(['constructor', 'toString', 'hasOwnProperty', '__proto__', 'not-a-period'])(
    'gives %s, which is no period, the values of the unknown period',
    (id) => {
      expect(boxGutterPresetFor(id)).toEqual(boxGutterPresetFor('unknown'))
    },
  )

  it('keeps every preset within the gutter rules of a roof', () => {
    for (const id of Object.keys(builtinBoxGutterPresets.entries)) {
      const { width, depth, liner } = boxGutterPresetFor(id)
      const gutter: BoxGutter = { kind: 'box', width, depth, liner }
      const roof = sampleRoof({}, { overhang: width })
      const outline = roof.outline.map((edge) => ({ ...edge, gutter }))
      expect(() => checkedRoof({ ...roof, outline })).not.toThrow()
    }
  })
})
