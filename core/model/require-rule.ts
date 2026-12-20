import type { Rejection, RuleNameWithoutDetail } from './rejection'

/** Thrown when a change would break a rule of the document. */
export class RuleError extends Error {
  override name = 'RuleError'

  constructor(readonly rejection: Rejection) {
    super(rejection.message)
  }
}

/**
 * Throws a RuleError that names the rule unless the rule holds. Editor fields show the message to
 * the user, so write it as a full sentence.
 */
export function requireRule(holds: boolean, rule: RuleNameWithoutDetail, message: string): void
/** A rule that has no name yet. */
export function requireRule(holds: boolean, message: string): void
export function requireRule(holds: boolean, ruleOrMessage: string, message?: string): void {
  if (holds) return
  const named =
    message === undefined
      ? { rule: 'rule/unnamed', message: ruleOrMessage }
      : { rule: ruleOrMessage, message }
  throw new RuleError({ ...named, detail: null } as Rejection)
}

/** The name of a rule and the sentence that says what it asks. */
export interface NamedRule {
  readonly rule: RuleNameWithoutDetail
  readonly message: string
}

/** Requires a finite number that also passes `within`. */
export function checkNumber(
  value: number,
  within: (value: number) => boolean,
  named: NamedRule | string,
): void {
  const { rule, message } =
    typeof named === 'string' ? ({ rule: 'rule/unnamed', message: named } as const) : named
  requireRule(Number.isFinite(value) && within(value), rule, message)
}
