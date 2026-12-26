import { rejectionOf } from '../commands/rejection-of'
import type { ElementRef } from '../elements/element-ref'
import type { Rejection, RuleName } from './rejection'

/** A rule that a stored project breaks, and the elements that break it. */
export interface RuleBreak {
  readonly rule: RuleName
  /**
   * A full sentence that says what is wrong; for a rule that commands refuse, the one that the
   * refusal shows.
   */
  readonly message: string
  /** Empty when the break is on a value of a floor, the site, or the project. */
  readonly elements: readonly ElementRef[]
}

export function refsTo(
  kind: string,
  ...items: readonly { readonly id: string }[]
): readonly ElementRef[] {
  return items.map(({ id }) => ({ kind, id }))
}

/** Asks a rule about stored values, through the function that throws for a refused command. */
type RuleCheck = () => void

/**
 * Why the check is refused, or null. An error that names no rule, which a value from a damaged file
 * can cause, is no break, and it must not keep the project from opening.
 */
export function refusalOf(check: RuleCheck): Rejection | null {
  try {
    check()
    return null
  } catch (error) {
    return rejectionOf(error)
  }
}

/** One break on the elements for each of the checks that a rule refuses. */
export function breaksOf(
  elements: readonly ElementRef[],
  ...checks: readonly RuleCheck[]
): RuleBreak[] {
  return checks.map(refusalOf).flatMap((rejection) => {
    if (rejection === null) return []
    const { rule, message } = rejection
    return [{ rule, message, elements }]
  })
}

export function pairsOf<Item>(items: readonly Item[]): [Item, Item][] {
  return items.flatMap((one, index) =>
    items.slice(index + 1).map((other): [Item, Item] => [one, other]),
  )
}
