import { LENGTH_TOLERANCE_MM } from '../../geometry/tolerance'
import { requireRule } from '../../model/require-rule'
import type { Opening, Wall } from '../../model/types'
import { reachPastHostWall } from '../../topology/openings'

/** Requires that the opening reaches no more than `allowedReachMm` past the end of its host wall. */
export function requireWithinWall(
  opening: Opening,
  walls: readonly Wall[],
  allowedReachMm = 0,
): void {
  requireRule(
    Number.isFinite(opening.position) && Number.isFinite(opening.width),
    'opening/within-wall',
    'The position and the width of an opening must be numbers',
  )
  requireRule(
    reachPastHostWall(opening, walls) <= allowedReachMm + LENGTH_TOLERANCE_MM,
    'opening/within-wall',
    'The opening would reach past the end of its wall',
  )
}
