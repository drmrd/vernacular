// Digits with an optional minus sign: no exponent, no unit, and no space.
const SIGNED_PLAIN_DECIMAL = /^-?(\d+\.?\d*|\.\d+)$/

/** The number typed in decimal digits, or undefined when the trimmed text is no plain decimal. */
export function parsePlainDecimal(text: string): number | undefined {
  const trimmed = text.trim()
  return SIGNED_PLAIN_DECIMAL.test(trimmed) ? Number(trimmed) : undefined
}
