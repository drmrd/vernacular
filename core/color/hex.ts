import type { Srgb } from './oklab'

const MAX_CHANNEL = 255
// Hexadecimal is base 16; naming the radix keeps no-magic-numbers satisfied.
const HEX_RADIX = 16
const HEX_PAIR_LENGTH = 2
const SHORTHAND_LENGTH = 3
const DIGITS = '([0-9a-f]{3}|[0-9a-f]{6})'
const READABLE_HEX = new RegExp(`^#?${DIGITS}$`, 'i')
const DRAWABLE_HEX = new RegExp(`^#${DIGITS}$`, 'i')

function channelToHex(channel: number): string {
  return Math.round(channel * MAX_CHANNEL)
    .toString(HEX_RADIX)
    .padStart(HEX_PAIR_LENGTH, '0')
}

export function formatHex(srgb: Srgb): string {
  return `#${channelToHex(srgb.r)}${channelToHex(srgb.g)}${channelToHex(srgb.b)}`
}

function channelFromHexPair(pair: string): number {
  return parseInt(pair, HEX_RADIX) / MAX_CHANNEL
}

/** The digits of a hex color of 3 or 6 digits, or `undefined` for a text that is no such color. */
function hexDigits(hex: string): string | undefined {
  return READABLE_HEX.exec(hex.trim())?.[1]
}

/** Whether `parseHex` can read the text. */
export function isReadableHex(hex: string): boolean {
  return hexDigits(hex) !== undefined
}

/** Whether the text has the form that every drawing surface reads: `#` and 3 or 6 digits. */
export function isDrawableHex(hex: string): boolean {
  return DRAWABLE_HEX.test(hex)
}

export function parseHex(hex: string): Srgb {
  const digits = hexDigits(hex)
  if (digits === undefined) {
    throw new Error(`Not a valid hex color: "${hex}"`)
  }
  const full = digits.length === SHORTHAND_LENGTH ? digits.replace(/(.)/g, '$1$1') : digits
  const pairs = full.match(/.{2}/g)!
  return {
    r: channelFromHexPair(pairs[0]!),
    g: channelFromHexPair(pairs[1]!),
    b: channelFromHexPair(pairs[2]!),
  }
}
