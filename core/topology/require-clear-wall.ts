import { drawnBays } from '../bay/bay-placement'
import { openingOverlapRejection } from '../model/opening-overlap'
import { RuleError } from '../model/require-rule'
import type { Floor, Opening } from '../model/types'
import { keptOnHostWall, openingsAsDrawn } from './openings'

/**
 * Requires that the opening shares no stretch of its wall with another opening or a bay of the floor.
 * All of them count where the floor draws them.
 */
export function requireClearWall(opening: Opening, floor: Floor): void {
  const { walls, openings } = floor
  const rejection = openingOverlapRejection(
    keptOnHostWall(opening, walls),
    openingsAsDrawn(openings, walls),
    drawnBays(floor),
  )
  if (rejection !== null) throw new RuleError(rejection)
}

/**
 * Requires that the opening shares no stretch of its wall with the others where they are stored. On a
 * wall too short for them, openings stored clear of each other can be drawn on one spot.
 */
export function requireClearOfStored(opening: Opening, others: readonly Opening[]): void {
  const rejection = openingOverlapRejection(opening, others, [])
  if (rejection !== null) throw new RuleError(rejection)
}
