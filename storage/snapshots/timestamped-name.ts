function escapeForPattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * A parser for names of the form `<prefix><digits><suffix>`: it returns the number the digits
 * spell, or undefined for any other name, so an empty, hex, exponent, or space-padded time is not one. Zero padding is accepted: `007` is 7.
 */
export function timestampedNameParser(
  prefix: string,
  suffix: string,
): (name: string) => number | undefined {
  const pattern = new RegExp(`^${escapeForPattern(prefix)}(\\d+)${escapeForPattern(suffix)}$`)
  return (name) => {
    const digits = pattern.exec(name)?.[1]
    return digits === undefined ? undefined : Number(digits)
  }
}
