import { describe, expect, it } from 'vitest'
import { colorFromHex, type Color } from '../color/color'
import { patternTreatment, solidTreatment, surfaceTintHex, tiledImageTreatment } from './paint'

const STORED_HEX = '#c8a070'
const TEXTURE = { scope: 'user', contentHash: 'c' } as const

const storedAs = (srgbHex: string): Color => ({ ...colorFromHex(STORED_HEX), srgbHex })

describe('the tint of a finish with a color that cannot be read', () => {
  it.each([
    ['a solid finish', solidTreatment(storedAs('tan'), 'matte')],
    ['a tiled image', tiledImageTreatment(TEXTURE, { tint: storedAs('tan') })],
    ['a pattern', patternTreatment('plank', 150, [storedAs('tan')])],
    ['a solid finish written without a hash', solidTreatment(storedAs('c8a070'), 'matte')],
  ])('is the stored color for %s', (_finish, treatment) => {
    expect(surfaceTintHex(treatment)).toBe(STORED_HEX)
  })

  it('stays the neutral color for a pattern with no colors', () => {
    expect(surfaceTintHex(patternTreatment('plank', 150, []))).toBe('#d8d4cc')
  })
})
