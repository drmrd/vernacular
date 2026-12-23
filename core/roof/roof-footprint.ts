import { cornersOf } from '../geometry/convex-loop-rules'
import { pointsCoincide } from '../geometry/tolerance'
import { requireRule } from '../model/require-rule'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'

/** Whether the loops have the same corners in the same order, wherever each loop starts. */
function areSameLoop(one: readonly Point[], other: readonly Point[]): boolean {
  if (one.length !== other.length) return false
  return other.some((_, offset) =>
    one.every((corner, index) => {
      const opposite = other[(index + offset) % other.length]
      return opposite !== undefined && pointsCoincide(corner, opposite)
    }),
  )
}

/** Whether the roof has the outline of one of the others. Pitch, overhang, and height play no part. */
export function repeatsRoofFootprint(roof: Roof, others: readonly Roof[]): boolean {
  const corners = cornersOf(roof.outline)
  return others.some((other) => areSameLoop(corners, cornersOf(other.outline)))
}

/** Requires that the roof stands where none of the others on its floor stands. */
export function requireDistinctRoofFootprint(roof: Roof, others: readonly Roof[]): void {
  requireRule(
    !repeatsRoofFootprint(roof, others),
    'roof/distinct-footprint',
    'Another roof on this floor already has this outline',
  )
}
