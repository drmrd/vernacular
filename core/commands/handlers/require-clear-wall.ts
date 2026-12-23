import { drawnBays } from '../../bay/bay-placement'
import { openingOverlapRejection } from '../../model/opening-overlap'
import { RuleError } from '../../model/require-rule'
import type { Floor, Opening } from '../../model/types'

/**
 * Requires that the opening shares no stretch of its wall with another opening of the floor, or with
 * a bay where the floor draws it.
 */
export function requireClearWall(opening: Opening, floor: Floor): void {
  const rejection = openingOverlapRejection(opening, floor.openings, drawnBays(floor))
  if (rejection !== null) throw new RuleError(rejection)
}
