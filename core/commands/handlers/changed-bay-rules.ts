import { BAY_SIZE_RULES, checkBayStretch } from '../../bay/bay-rules'
import { bayStretch } from '../../bay/bay-span'
import type { Bay } from '../../model/bay'
import type { Floor } from '../../model/types'

function takesNewWall(before: Bay, after: Bay): boolean {
  const [old, taken] = [bayStretch(before), bayStretch(after)]
  return !(taken.from >= old.from && taken.to <= old.to)
}

/**
 * The message of the first rule that a change to a bay breaks, or undefined for none. A rule that
 * the bay broke before does not count unless the change makes it worse, so a bay that another edit
 * left in a bad place can still be edited.
 */
export function checkBayChange(before: Bay, after: Bay, floor: Floor): string | undefined {
  const broken = BAY_SIZE_RULES.find(
    ({ shortfall }) => !(shortfall(after) <= Math.max(0, shortfall(before))),
  )
  if (broken !== undefined) return broken.message
  return takesNewWall(before, after) ? checkBayStretch(after, floor) : undefined
}
