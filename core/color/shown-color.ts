import { colorFromHex, colorFromOkLab, type Color } from './color'
import { formatHex, isDrawableHex, isReadableHex, parseHex } from './hex'
import type { OkLab } from './oklab'

/**
 * The color of a surface with no finish, of a pattern with no colors (which the registry never
 * seeds), and of a color whose stored values say nothing.
 */
export const NEUTRAL_COLOR: Color = colorFromHex('#d8d4cc')

/**
 * The color to draw for a stored one (ADR-0330), with an `srgbHex` that can always be drawn. The
 * stored color itself never changes, so a file keeps the text it came with.
 */
export function shownColor(color: Color): Color {
  if (isDrawableHex(color.srgbHex)) {
    return color
  }
  if (isReadableHex(color.srgbHex)) {
    return { ...color, srgbHex: formatHex(parseHex(color.srgbHex)) }
  }
  if (!hasFiniteOkLab(color)) {
    return NEUTRAL_COLOR
  }
  const built = colorFromOkLab(color.oklab, color.originalSpec)
  // A finite value can still be too large to convert, and its hex is then no color.
  return isReadableHex(built.srgbHex) ? built : NEUTRAL_COLOR
}

/**
 * The file check refuses a color with no OKLab value, but `shownColor` also answers for a color
 * that did not pass that check.
 */
function hasFiniteOkLab(color: { oklab?: Partial<OkLab> }): boolean {
  const { oklab } = color
  return [oklab?.L, oklab?.a, oklab?.b].every((value) => Number.isFinite(value))
}
