import type { BayRuleName, Rejection } from '../model/rejection'
import { BAY_MESSAGES } from './bay-messages'

type BayMessageKey = keyof typeof BAY_MESSAGES

/** The rule that each message of a bay names when a command that breaks it is rejected. */
const RULE_OF_MESSAGE: { readonly [Key in BayMessageKey]: BayRuleName } = {
  hostWallMissing: 'bay/host-wall',
  notOnTheWall: 'bay/on-the-wall',
  widthTooSmall: 'bay/size',
  depthTooSmall: 'bay/size',
  sideAngleOutOfRange: 'bay/size',
  frontTooShort: 'bay/size',
  wallThicknessNotPositive: 'bay/size',
  headHeightNotPositive: 'bay/size',
  segmentsNotWhole: 'bay/size',
  bowTooDeep: 'bay/size',
  segmentsOutOfRange: 'bay/size',
  acrossAnOpening: 'bay/clear-span',
  acrossAnotherBay: 'bay/clear-span',
  acrossAJunction: 'bay/clear-span',
  windowTooNarrow: 'bay/facet-window',
  windowTooWideForTheFacet: 'bay/facet-window',
  windowOffTheFacet: 'bay/facet-window',
  windowHeightNotPositive: 'bay/facet-window',
  sillBelowTheFloor: 'bay/facet-window',
  jambBelowZero: 'bay/facet-window',
  projectingWindowOnAFacet: 'bay/facet-window',
  orielOnTheLowestFloor: 'bay/support',
}

const RULE_BY_MESSAGE = new Map<string, BayRuleName>(
  (Object.keys(BAY_MESSAGES) as BayMessageKey[]).map((key) => [
    BAY_MESSAGES[key],
    RULE_OF_MESSAGE[key],
  ]),
)

/** The rejection of the bay rule that gives `message`. A message that no bay rule gives is a fault. */
export function bayRejection(message: string): Rejection {
  const rule = RULE_BY_MESSAGE.get(message)
  if (rule === undefined) throw new Error(`No bay rule gives the message "${message}"`)
  return { rule, message, detail: null }
}
