import { describe, expect, it } from 'vitest'
import { builtinPeriods } from './periods'
import { PORCH_PRESET_REGISTRY_VERSION, builtinPorchPresets, porchPresetFor } from './porch-presets'

const VICTORIAN_SUPPORTS = {
  shape: 'round',
  columnWidth: 150,
  maximumSpacing: 2400,
  pierHeight: 750,
  pierWidth: 400,
}
const VICTORIAN_PRESET = {
  deckDrop: 50,
  supports: VICTORIAN_SUPPORTS,
  railing: { height: 750 },
  roof: { form: 'hip', pitch: 0.25, overhang: 300 },
}
const UNKNOWN_SUPPORTS = {
  shape: 'square',
  columnWidth: 150,
  maximumSpacing: 2400,
  pierHeight: 0,
}
const UNKNOWN_ROOF = { form: 'shed', pitch: 0.2, overhang: 300 }

describe('porch presets', () => {
  it('has an entry for every period of the period registry', () => {
    expect(Object.keys(builtinPorchPresets.entries).sort()).toEqual(
      Object.keys(builtinPeriods.entries).sort(),
    )
    expect(builtinPorchPresets.version).toBe(PORCH_PRESET_REGISTRY_VERSION)
  })

  it.each(['victorian', 'edwardian'])(
    'gives a %s porch round columns on piers, a railing, and a hip roof',
    (period) => {
      expect(porchPresetFor(period)).toMatchObject(VICTORIAN_PRESET)
    },
  )

  it('gives an antebellum porch tall square columns on the deck, no railing, and a hip roof', () => {
    const preset = porchPresetFor('antebellum')
    expect(preset.supports).toMatchObject({
      shape: 'square',
      columnWidth: 250,
      maximumSpacing: 3000,
      pierHeight: 0,
    })
    expect(preset.railing).toBeUndefined()
    expect(preset.roof).toEqual({ form: 'hip', pitch: 0.2, overhang: 300 })
  })

  it('gives an interwar porch square columns on piers, no railing, and a wide-eaved hip roof', () => {
    const preset = porchPresetFor('interwar')
    expect(preset.supports).toEqual({
      shape: 'square',
      columnWidth: 300,
      maximumSpacing: 3600,
      pierHeight: 900,
      pierWidth: 500,
    })
    expect(preset.railing).toBeUndefined()
    expect(preset.roof).toEqual({ form: 'hip', pitch: 0.33, overhang: 500 })
  })

  it('gives a postwar porch no supports, no railing, and no roof', () => {
    const preset = porchPresetFor('postwar')
    expect(preset.supports).toBeUndefined()
    expect(preset.railing).toBeUndefined()
    expect(preset.roof).toBeUndefined()
  })

  it.each(['contemporary', 'unknown'])(
    'gives a %s porch plain square columns, no railing, and a shed roof',
    (period) => {
      const preset = porchPresetFor(period)
      expect(preset.supports).toMatchObject(UNKNOWN_SUPPORTS)
      expect(preset.railing).toBeUndefined()
      expect(preset.roof).toEqual(UNKNOWN_ROOF)
    },
  )

  it.each(['colonial', 'early-republic'])(
    'gives a %s porch the values of the unknown period',
    (period) => {
      expect({ ...porchPresetFor(period), id: 'unknown' }).toEqual(porchPresetFor('unknown'))
    },
  )

  it.each(['constructor', 'toString', 'hasOwnProperty', '__proto__'])(
    'gives the inherited object member %s the unknown preset',
    (id) => {
      expect(porchPresetFor(id)).toEqual(porchPresetFor('unknown'))
    },
  )

  it('drops every porch deck 50 millimeters below the floor', () => {
    for (const id of Object.keys(builtinPorchPresets.entries)) {
      expect(porchPresetFor(id).deckDrop).toBe(50)
    }
  })

  it('spaces every preset column wider than the column and its pier', () => {
    for (const id of Object.keys(builtinPorchPresets.entries)) {
      const supports = porchPresetFor(id).supports
      if (supports === undefined) continue
      expect(supports.maximumSpacing).toBeGreaterThan(supports.columnWidth)
      expect(supports.maximumSpacing).toBeGreaterThan(supports.pierWidth)
    }
  })
})
