import type { Bay } from '../model/bay'
import { BAY_MESSAGES, type BayMessage } from './bay-messages'

/** A rule on the values that a bay stores, whatever wall it stands on. */
export interface BayRule {
  /** What a bay that breaks the rule is told. A function where the bay decides the words. */
  readonly message: BayMessage | ((bay: Bay) => BayMessage)
  /** How far the bay falls short of the rule. 0 or less means that the bay keeps it. */
  readonly shortfall: (bay: Bay) => number
}

/** What a bay that breaks the rule is told. */
export function messageOfRule({ message }: BayRule, bay: Bay): BayMessage {
  return typeof message === 'function' ? message(bay) : message
}

export function isPositive(value: number): boolean {
  return Number.isFinite(value) && value > 0
}

export function isZeroOrMore(value: number): boolean {
  return Number.isFinite(value) && value >= 0
}

/** The shortfall of a rule that is either kept or broken, with nothing between. */
export function keptOrBroken(isKept: boolean): number {
  return isKept ? 0 : Infinity
}

/** A rule that a bay either keeps or breaks. A value that the bay does not store breaks nothing. */
export function valueRule(
  message: BayMessage,
  valueOf: (bay: Bay) => number | undefined,
  isAllowed: (value: number) => boolean,
): BayRule {
  return {
    message,
    shortfall: (bay) => {
      const value = valueOf(bay)
      return keptOrBroken(value === undefined || isAllowed(value))
    },
  }
}

/** The rules on what does not shape the facets. A bay that breaks one can still be drawn. */
export const BAY_VALUE_RULES: readonly BayRule[] = [
  valueRule(BAY_MESSAGES.headHeightNotPositive, (bay) => bay.headHeight, isPositive),
  valueRule(BAY_MESSAGES.segmentsNotWhole, (bay) => bay.segments, Number.isInteger),
  valueRule(BAY_MESSAGES.windowHeightNotPositive, (bay) => bay.glazing?.height, isPositive),
  valueRule(BAY_MESSAGES.sillBelowTheFloor, (bay) => bay.glazing?.sillHeight, isZeroOrMore),
  valueRule(BAY_MESSAGES.jambBelowZero, (bay) => bay.glazing?.jamb, isZeroOrMore),
]
