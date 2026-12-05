/* eslint-disable no-magic-numbers -- the published sRGB and Khronos Neutral constants, written as the references state them */
export type RgbTriple = readonly [number, number, number]

const START_COMPRESSION = 0.8 - 0.04
const DESATURATION = 0.15
const EIGHT_BIT_STEPS = 255

/** Decodes one 0-255 sRGB channel to linear light. */
function decodeSrgb(channel: number): number {
  const value = channel / EIGHT_BIT_STEPS
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

/** Encodes linear light to an unrounded 0-255 sRGB channel. */
function encodeSrgb(linear: number): number {
  const clamped = Math.min(Math.max(linear, 0), 1)
  const value = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055
  return value * EIGHT_BIT_STEPS
}

/** Reads `#rrggbb` as 8-bit display channels. */
export function displayChannelsOf(hex: string): RgbTriple {
  const value = parseInt(hex.slice(1), 16)
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]
}

/** The linear light a display color stands for. */
export function linearLightOf(hex: string): RgbTriple {
  const [r, g, b] = displayChannelsOf(hex)
  return [decodeSrgb(r), decodeSrgb(g), decodeSrgb(b)]
}

/**
 * The Khronos PBR Neutral operator exactly as the renderer applies it to a scene-linear color,
 * written out here so the tests do not lean on the code under test.
 */
export function neutralToneMap(color: RgbTriple): RgbTriple {
  const lowest = Math.min(...color)
  const offset = lowest < 0.08 ? lowest - 6.25 * lowest * lowest : 0.04
  const [r, g, b] = color
  const shifted: RgbTriple = [r - offset, g - offset, b - offset]
  const peak = Math.max(...shifted)
  if (peak < START_COMPRESSION) return shifted
  const room = 1 - START_COMPRESSION
  const newPeak = 1 - (room * room) / (peak + room - START_COMPRESSION)
  const blend = 1 - 1 / (DESATURATION * (peak - newPeak) + 1)
  const scale = newPeak / peak
  const [sr, sg, sb] = [shifted[0] * scale, shifted[1] * scale, shifted[2] * scale] as const
  return [sr + (newPeak - sr) * blend, sg + (newPeak - sg) * blend, sb + (newPeak - sb) * blend]
}

/** The 0-255 channels a pixel shows after Neutral tone mapping and sRGB output encoding. */
export function displayedChannelsAfterNeutral(sceneLinear: RgbTriple): RgbTriple {
  const [r, g, b] = neutralToneMap(sceneLinear)
  return [encodeSrgb(r), encodeSrgb(g), encodeSrgb(b)]
}

/** The largest per-channel distance between two 0-255 pixels. */
export function largestChannelGap(first: RgbTriple, second: RgbTriple): number {
  const [r1, g1, b1] = first
  const [r2, g2, b2] = second
  return Math.max(Math.abs(r1 - r2), Math.abs(g1 - g2), Math.abs(b1 - b2))
}
