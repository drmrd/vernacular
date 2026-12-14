/**
 * A rule of the document that a change would break. A field shows the message to the user,
 * so every message given to `requireRule` is a full sentence for the user.
 */
export class RuleError extends Error {
  override name = 'RuleError'
}

/** Throws a RuleError with `message` unless the rule holds. */
export function requireRule(holds: boolean, message: string): void {
  if (!holds) throw new RuleError(message)
}

/** Requires a finite number that also passes `within`. */
export function checkNumber(
  value: number,
  within: (value: number) => boolean,
  message: string,
): void {
  requireRule(Number.isFinite(value) && within(value), message)
}
