import { describe, expect, it } from 'vitest'
import { builtinBayTypes } from '../index'
import { builtinElementTypes } from './element-types'
import { getEntry } from './registry'

function bowWindow() {
  const entry = getEntry(builtinBayTypes, 'bow-window')
  if (entry === undefined) throw new Error('The bay type registry does not hold the bow window')
  return entry
}

describe('the bow window in the bay type registry', () => {
  it('is a type of the bow form with a label to show', () => {
    expect(bowWindow().form).toBe('bow')
    expect(bowWindow().label).not.toBe('')
  })

  it('starts at 2400 wide and 450 deep, with 5 facets and a casement window', () => {
    expect(bowWindow().defaults).toEqual({
      width: 2400,
      depth: 450,
      segments: 5,
      glazing: { type: 'casement-window', height: 1350, sillHeight: 750, jamb: 150 },
    })
  })

  it('offers presets of 4, 5, and 6 lights, in that order', () => {
    const { presets } = bowWindow()

    expect(presets.map((preset) => preset.values)).toMatchObject([
      { segments: 4 },
      { segments: 5 },
      { segments: 6 },
    ])
  })

  it('gives the preset of 5 lights the size of the defaults', () => {
    expect(bowWindow().presets[1]?.values).toEqual({ width: 2400, depth: 450, segments: 5 })
  })

  // A period bow keeps one size of light and one curve, so a bow of more lights is wider and deeper.
  it('keeps the width of a light in the presets of 4 and 6 lights, so the bow grows with the count', () => {
    const { presets } = bowWindow()

    expect(presets[0]?.values).toEqual({ width: 2000, depth: 300, segments: 4 })
    expect(presets[2]?.values).toEqual({ width: 2800, depth: 650, segments: 6 })
  })

  it('names the presets "4 lights", "5 lights", and "6 lights" with the ids lights-4, lights-5, and lights-6', () => {
    const { presets } = bowWindow()

    expect(presets.map((preset) => [preset.id, preset.label])).toEqual([
      ['lights-4', '4 lights'],
      ['lights-5', '5 lights'],
      ['lights-6', '6 lights'],
    ])
  })

  it('gives every preset an id and a label of its own', () => {
    const { presets } = bowWindow()

    expect(new Set(presets.map((preset) => preset.id)).size).toBe(3)
    expect(new Set(presets.map((preset) => preset.label)).size).toBe(3)
    expect(presets.every((preset) => preset.id !== '' && preset.label !== '')).toBe(true)
  })

  it('names a window type that the element type registry holds', () => {
    expect(getEntry(builtinElementTypes, bowWindow().defaults.glazing.type)).toBeDefined()
  })
})
