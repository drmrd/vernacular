/** Throws an Error with `message` unless the rule holds. */
export function requireRule(holds: boolean, message: string): void {
  if (!holds) throw new Error(message)
}

/** Requires a finite number that also passes `within`. */
export function checkNumber(
  value: number,
  within: (value: number) => boolean,
  message: string,
): void {
  requireRule(Number.isFinite(value) && within(value), message)
}
