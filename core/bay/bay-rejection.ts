import type { BayRuleName, Rejection } from '../model/rejection'
import { RuleError } from '../model/require-rule'
import { BAY_MESSAGES, type BayMessage } from './bay-messages'

/** The rule that each message of a bay names when a command that breaks it is rejected. */
const RULE_OF_MESSAGE: { readonly [Message in BayMessage]: BayRuleName } = {
  [BAY_MESSAGES.hostWallMissing]: 'bay/host-wall',
  [BAY_MESSAGES.notOnTheWall]: 'bay/on-the-wall',
  [BAY_MESSAGES.widthTooSmall]: 'bay/width',
  [BAY_MESSAGES.depthTooSmall]: 'bay/depth',
  [BAY_MESSAGES.leftSideTooShallow]: 'bay/depth',
  [BAY_MESSAGES.rightSideTooShallow]: 'bay/depth',
  [BAY_MESSAGES.sideAngleOutOfRange]: 'bay/side-angle',
  [BAY_MESSAGES.frontTooShort]: 'bay/front',
  [BAY_MESSAGES.frontTooSkewed]: 'bay/front',
  [BAY_MESSAGES.frontCornerTooFlat]: 'bay/front',
  [BAY_MESSAGES.wallThicknessNotPositive]: 'bay/wall-thickness',
  [BAY_MESSAGES.headHeightNotPositive]: 'bay/head-height',
  [BAY_MESSAGES.segmentsNotWhole]: 'bay/facet-count',
  [BAY_MESSAGES.segmentsOutOfRange]: 'bay/facet-count',
  [BAY_MESSAGES.bowTooDeep]: 'bay/bow-depth',
  [BAY_MESSAGES.noBowOfThatSize]: 'bay/bow-size',
  [BAY_MESSAGES.acrossAnOpening]: 'bay/clear-span',
  [BAY_MESSAGES.acrossAnotherBay]: 'bay/clear-span',
  [BAY_MESSAGES.acrossAJunction]: 'bay/clear-span',
  [BAY_MESSAGES.windowHeightNotPositive]: 'bay/window-height',
  [BAY_MESSAGES.sillBelowTheFloor]: 'bay/window-sill',
  [BAY_MESSAGES.jambBelowZero]: 'bay/window-jamb',
  [BAY_MESSAGES.windowTooNarrow]: 'bay/window-width',
  [BAY_MESSAGES.windowTooWideForTheFacet]: 'bay/window-width',
  [BAY_MESSAGES.windowOffTheFacet]: 'bay/window-on-facet',
  [BAY_MESSAGES.projectingWindowOnAFacet]: 'bay/window-projects',
  [BAY_MESSAGES.orielOnTheLowestFloor]: 'bay/support',
}

/** The rejection of the bay rule that gives `message`. */
export function bayRejection(message: BayMessage): Rejection {
  return { rule: RULE_OF_MESSAGE[message], message, detail: null }
}

export function requireNoRefusal(refusal: BayMessage | undefined): void {
  if (refusal !== undefined) throw new RuleError(bayRejection(refusal))
}
