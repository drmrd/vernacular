import { BAY_RULES, checkBayStretch, checkBaySupport } from '../../bay/bay-rules'
import { messageOfRule } from '../../bay/bay-value-rules'
import type { BayMessage } from '../../bay/bay-messages'
import { floorAsDrawn, slidOntoHostWall } from '../../bay/bay-placement'
import { bayStretch } from '../../bay/bay-span'
import type { Bay } from '../../model/bay'
import type { Floor } from '../../model/types'

function takesNewWall(before: Bay, after: Bay): boolean {
  const [old, taken] = [bayStretch(before), bayStretch(after)]
  return !(taken.from >= old.from && taken.to <= old.to)
}

/**
 * The changed bay, moved back onto its wall when the change takes wall that the bay did not take
 * where it is drawn. A change that takes no new wall keeps the stored place.
 */
export function slidBackIfItTakesNewWall(before: Bay, after: Bay, floor: Floor): Bay {
  const slid = slidOntoHostWall(after, floor)
  return takesNewWall(slidOntoHostWall(before, floor), slid) ? slid : after
}

/**
 * The floor of a bay, and every floor of its project. The stretch of the bay is judged on its floor,
 * and its support on both.
 */
interface BayFloors {
  readonly floor: Floor
  readonly floors: readonly Floor[]
}

/** The support rule, which no change can make worse for a bay that stood on brackets before. */
function checkSupportChange(
  before: Bay,
  after: Bay,
  { floor, floors }: BayFloors,
): BayMessage | undefined {
  return before.support === 'bracket' ? undefined : checkBaySupport(after, floor, floors)
}

/**
 * The message of the first rule that a change to a bay breaks, or undefined for none. A rule that
 * the bay broke before does not count unless the change makes it worse, so a bay that another edit
 * left in a bad place can still be edited. The bay is compared with the openings and the other bays
 * where they are drawn, and a bay that is set aside blocks none. A change that leaves the stored
 * place alone is judged by the place where the bay is drawn, before and after.
 */
export function checkBayChange(
  before: Bay,
  after: Bay,
  bayFloors: BayFloors,
): BayMessage | undefined {
  const { floor } = bayFloors
  const broken = BAY_RULES.find(
    ({ shortfall }) => !(shortfall(after) <= Math.max(0, shortfall(before))),
  )
  if (broken !== undefined) return messageOfRule(broken, after)
  const taken = after.position === before.position ? slidOntoHostWall(after, floor) : after
  const stretchRefusal = takesNewWall(slidOntoHostWall(before, floor), taken)
    ? checkBayStretch(after, floorAsDrawn(floor))
    : undefined
  return stretchRefusal ?? checkSupportChange(before, after, bayFloors)
}
