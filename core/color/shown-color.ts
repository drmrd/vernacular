import { colorFromHex, colorFromOkLab, type Color } from './color'
import { formatHex, isReadableHex, parseHex } from './hex'
import type { OkLab } from './oklab'

/**
 * The color of a surface with no finish, of a pattern with no colors (which the registry never
 * seeds), and of a color whose stored values say nothing.
 */
export const NEUTRAL_COLOR: Color = colorFromHex('#d8d4cc')

/** The form that every drawing surface reads the same: `#` and 3 or 6 digits. */
const DRAWABLE_HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

/**
 * The color to draw for a stored one (ADR-0330), with an `srgbHex` that can always be drawn. The
 * stored color itself never changes, so a file keeps the text it came with.
 */
export function shownColor(color: Color): Color {
  if (DRAWABLE_HEX.test(color.srgbHex)) {
    return color
  }
  if (isReadableHex(color.srgbHex)) {
    return { ...color, srgbHex: formatHex(parseHex(color.srgbHex)) }
  }
  return hasFiniteOkLab(color) ? colorFromOkLab(color.oklab, color.originalSpec) : NEUTRAL_COLOR
}

/** A file can hold a color with no OKLab value, although the type promises one. */
function hasFiniteOkLab(color: { oklab?: Partial<OkLab> }): boolean {
  const { oklab } = color
  return [oklab?.L, oklab?.a, oklab?.b].every((value) => Number.isFinite(value))
}
