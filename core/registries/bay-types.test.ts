import { describe, expect, it } from 'vitest'
import { BAY_TYPE_REGISTRY_VERSION, builtinBayTypes } from '../index'
import { builtinElementTypes } from './element-types'
import { getEntry } from './registry'

const DEFAULT_WINDOW = {
  type: 'double-hung-window',
  height: 1500,
  sillHeight: 600,
  jamb: 150,
}

describe('the bay type registry', () => {
  it('holds the canted bay, the box bay, and the bow window with their forms and labels', () => {
    expect(Object.keys(builtinBayTypes.entries).sort()).toEqual([
      'bow-window',
      'box-bay',
      'canted-bay',
    ])
    expect(getEntry(builtinBayTypes, 'canted-bay')).toMatchObject({ form: 'canted' })
    expect(getEntry(builtinBayTypes, 'box-bay')).toMatchObject({ form: 'box' })
    for (const entry of Object.values(builtinBayTypes.entries)) {
      expect(entry.label).not.toBe('')
    }
  })

  it('carries a registry version', () => {
    expect(builtinBayTypes.version).toBe(BAY_TYPE_REGISTRY_VERSION)
    expect(BAY_TYPE_REGISTRY_VERSION).toBe(1)
  })

  it('starts the canted bay at 2400 wide, 600 deep, and 45 degrees, with a double-hung window', () => {
    expect(getEntry(builtinBayTypes, 'canted-bay')?.defaults).toEqual({
      width: 2400,
      depth: 600,
      sideAngle: 45,
      glazing: DEFAULT_WINDOW,
    })
  })

  it('starts the box bay at 1800 wide and 450 deep with no side angle', () => {
    expect(getEntry(builtinBayTypes, 'box-bay')?.defaults).toEqual({
      width: 1800,
      depth: 450,
      glazing: DEFAULT_WINDOW,
    })
  })

  it('offers the canted bay at 45 degrees, at 30 degrees, and as an oriel', () => {
    const presets = getEntry(builtinBayTypes, 'canted-bay')?.presets ?? []

    expect(presets.map((preset) => preset.id)).toEqual(['degrees-45', 'degrees-30', 'oriel'])
    expect(presets.map((preset) => preset.values)).toEqual([
      { width: 2400, depth: 600, sideAngle: 45 },
      { width: 2400, depth: 450, sideAngle: 30 },
      { width: 1800, depth: 450, sideAngle: 45, support: 'bracket' },
    ])
  })

  it('offers the box bay on the ground and on brackets', () => {
    const presets = getEntry(builtinBayTypes, 'box-bay')?.presets ?? []

    expect(presets.map((preset) => preset.id)).toEqual(['on-the-ground', 'on-brackets'])
    expect(presets.map((preset) => preset.values)).toEqual([
      { width: 1800, depth: 450 },
      { width: 1800, depth: 450, support: 'bracket' },
    ])
  })

  it('gives every preset a label to show in the tool', () => {
    for (const entry of Object.values(builtinBayTypes.entries)) {
      for (const preset of entry.presets) {
        expect(preset.label).not.toBe('')
      }
    }
  })

  it('names window types that the element type registry holds', () => {
    for (const entry of Object.values(builtinBayTypes.entries)) {
      expect(getEntry(builtinElementTypes, entry.defaults.glazing.type)).toBeDefined()
    }
  })
})
