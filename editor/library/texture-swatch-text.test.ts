import { describe, expect, it } from 'vitest'
import { formatAdaptiveLength, preferencesForUnits } from '../../core'
import { tileSizeLabel } from './texture-swatch-text'

describe('tileSizeLabel', () => {
  it('writes the tile size as width × height in metric units', () => {
    const units = preferencesForUnits('metric')

    expect(tileSizeLabel({ width: 1200, height: 600 }, units)).toBe(
      `${formatAdaptiveLength(1200, units)} × ${formatAdaptiveLength(600, units)}`,
    )
  })

  it('writes the tile size as width × height in imperial units', () => {
    const units = preferencesForUnits('imperial')

    expect(tileSizeLabel({ width: 1200, height: 600 }, units)).toBe(
      `${formatAdaptiveLength(1200, units)} × ${formatAdaptiveLength(600, units)}`,
    )
  })

  it('gives the two systems different text for the same tile', () => {
    const tile = { width: 1200, height: 600 }

    expect(tileSizeLabel(tile, preferencesForUnits('metric'))).not.toBe(
      tileSizeLabel(tile, preferencesForUnits('imperial')),
    )
  })
})
