/**
 * Thrown when a change would break a rule of the document. Editor fields show its message
 * to the user, so write each message passed to `requireRule` as a full sentence.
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
