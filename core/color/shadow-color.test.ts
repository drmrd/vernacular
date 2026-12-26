import { describe, expect, it } from 'vitest'
import * as core from '../index'
import { colorFromHex } from './color'
import { mixColors, shadowColor } from './operations'

const BLACK = colorFromHex('#000000')
const SHARE_OF_BLACK = 0.3

describe('shadowColor', () => {
  it.each(['#e8e4da', '#7a5c42', '#2f5d50'])('mixes %s three tenths of the way to black', (hex) => {
    const color = colorFromHex(hex)

    expect(shadowColor(color)).toEqual(mixColors(color, BLACK, SHARE_OF_BLACK))
  })

  it('leaves black black', () => {
    expect(shadowColor(BLACK).srgbHex).toBe('#000000')
  })

  it('is exported from the core barrel', () => {
    expect(core.shadowColor).toBeTypeOf('function')
    expect(core.shadowColor).toBe(shadowColor)
  })
})
