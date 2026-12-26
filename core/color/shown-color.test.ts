import { describe, expect, it } from 'vitest'
import { colorFromHex, colorFromOkLab, NEUTRAL_COLOR, parseHex, shownColor, type Color } from '..'

const STORED_HEX = '#c8a070'
const OTHER_HEX = '#224466'
const SOURCE = 'paint card 12'
const SIX_DIGITS = /^#[0-9a-f]{6}$/i

// eslint-disable-next-line @typescript-eslint/naming-convention -- L is the published OKLab lightness axis
const lab = (L: number, a: number, b: number) => ({ L, a, b })

/** A color with the OKLab value of `STORED_HEX` under a text of the caller's choice. */
function storedAs(srgbHex: string): Color {
  return { ...colorFromHex(STORED_HEX, SOURCE), srgbHex }
}

describe('the color that a stored color shows', () => {
  it.each(['tan', '#c8a070ff', ''])(
    'draws the unreadable text "%s" from the stored OKLab value',
    (text) => {
      const shown = shownColor(storedAs(text))

      expect(shown.srgbHex).toBe(STORED_HEX)
      expect(shown.originalSpec).toBe(SOURCE)
    },
  )

  it.each([STORED_HEX, '#abc'])('gives the color written as %s back as it is', (text) => {
    const color = storedAs(text)

    expect(shownColor(color)).toBe(color)
  })

  it.each(['c8a070', ' #c8a070 '])(
    'writes "%s" as six digits after a hash and keeps the other values',
    (srgbHex) => {
      const color = { ...colorFromHex(OTHER_HEX, SOURCE), srgbHex }

      expect(shownColor(color)).toEqual({
        oklab: color.oklab,
        srgbHex: STORED_HEX,
        originalSpec: SOURCE,
      })
    },
  )

  it('gives the neutral color when neither the text nor the OKLab value can be read', () => {
    const notFinite = { srgbHex: 'tan', oklab: lab(Number.NaN, 0, 0) }
    const absent = { srgbHex: 'tan' } as Color

    expect(shownColor(notFinite)).toEqual(NEUTRAL_COLOR)
    expect(shownColor(absent)).toEqual(NEUTRAL_COLOR)
    expect(NEUTRAL_COLOR.srgbHex).toBe('#d8d4cc')
  })
})

describe('a color made from an OKLab value outside sRGB', () => {
  it.each([
    ['above the range', lab(0.9, 0.4, 0.2)],
    ['below the range', lab(0.5, -0.4, 0)],
  ])('has a hex text that can be read, with a channel %s', (_where, oklab) => {
    const { srgbHex } = colorFromOkLab(oklab)

    expect(srgbHex).toMatch(SIX_DIGITS)
    expect(() => parseHex(srgbHex)).not.toThrow()
  })
})
