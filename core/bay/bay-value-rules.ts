import type { Bay, BayFacetWindow } from '../model/bay'
import { BAY_MESSAGES, type BayMessage } from './bay-messages'

/** A rule on the values that a bay stores, whatever wall it stands on. */
export interface BayRule {
  readonly message: BayMessage
  /** How far the bay falls short of the rule. 0 or less means that the bay keeps it. */
  readonly shortfall: (bay: Bay) => number
}

export function isPositive(value: number): boolean {
  return Number.isFinite(value) && value > 0
}

function isZeroOrMore(value: number): boolean {
  return Number.isFinite(value) && value >= 0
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
      return value === undefined || isAllowed(value) ? 0 : Infinity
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

/** The message of the height or the sill that a window cannot have, or undefined for none. */
export function checkWindowHeights({
  height,
  sillHeight,
}: Pick<BayFacetWindow, 'height' | 'sillHeight'>): BayMessage | undefined {
  if (!isPositive(height)) return BAY_MESSAGES.windowHeightNotPositive
  return isZeroOrMore(sillHeight) ? undefined : BAY_MESSAGES.sillBelowTheFloor
}
