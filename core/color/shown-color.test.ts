import { describe, expect, it } from 'vitest'
import { colorFromHex, colorFromOkLab, NEUTRAL_COLOR, shownColor, type Color } from '..'

const STORED_HEX = '#c8a070'
const OTHER_HEX = '#224466'
const SOURCE = 'paint card 12'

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

  it.each([STORED_HEX, '#abc', '#C8A070'])(
    'gives the color written as %s back as it is',
    (text) => {
      const color = storedAs(text)

      expect(shownColor(color)).toBe(color)
    },
  )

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

  it.each([
    ['NaN in L', lab(Number.NaN, 0, 0)],
    ['NaN in a', lab(0.5, Number.NaN, 0)],
    ['NaN in b', lab(0.5, 0, Number.NaN)],
    ['an infinite L', lab(Number.POSITIVE_INFINITY, 0, 0)],
  ])('gives the neutral color for an unreadable text with %s', (_what, oklab) => {
    expect(shownColor({ srgbHex: 'tan', oklab })).toEqual(NEUTRAL_COLOR)
  })

  it('gives the neutral color for an unreadable text with no OKLab value', () => {
    const absent = { srgbHex: 'tan' } as Color

    expect(shownColor(absent)).toEqual(NEUTRAL_COLOR)
    expect(NEUTRAL_COLOR.srgbHex).toBe('#d8d4cc')
  })

  it('gives the neutral color when a finite OKLab value is too large to make a color from', () => {
    expect(shownColor({ srgbHex: 'tan', oklab: lab(1e200, 0, 0) })).toEqual(NEUTRAL_COLOR)
  })
})

describe('a color made from an OKLab value outside sRGB', () => {
  it.each([
    ['above the range', lab(0.9, 0.4, 0.2), '#ff0000'],
    ['below the range', lab(0.5, -0.4, 0), '#00986c'],
  ])('holds a channel %s inside sRGB and keeps the OKLab value', (_where, oklab, held) => {
    const color = colorFromOkLab(oklab)

    expect(color.srgbHex).toBe(held)
    expect(color.oklab).toEqual(oklab)
  })
})
