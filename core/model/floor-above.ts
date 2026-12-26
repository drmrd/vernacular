import { requireRule } from './require-rule'
import type { Floor, Stair } from './types'

/** The floor with the lowest elevation above `floor`, the first in the list on a tie. */
export function floorAbove(floors: readonly Floor[], floor: Floor): Floor | undefined {
  const higher = floors.filter((candidate) => candidate.elevation > floor.elevation)
  const lowestElevation = Math.min(...higher.map((candidate) => candidate.elevation))
  return higher.find((candidate) => candidate.elevation === lowestElevation)
}

/** The id of the `floorAbove` of `floor`. */
export function floorAboveOf(floors: readonly Floor[], floor: Floor): string | undefined {
  return floorAbove(floors, floor)?.id
}

/** The floor with the highest elevation below `floor`, the first in the list on a tie. */
export function floorBelow(floors: readonly Floor[], floor: Floor): Floor | undefined {
  const lower = floors.filter((candidate) => candidate.elevation < floor.elevation)
  const highestElevation = Math.max(...lower.map((candidate) => candidate.elevation))
  return lower.find((candidate) => candidate.elevation === highestElevation)
}

/** The id of the `floorBelow` of `floor`. */
export function floorBelowOf(floors: readonly Floor[], floor: Floor): string | undefined {
  return floorBelow(floors, floor)?.id
}

/** Requires that the stair starts on one of the floors, and that a floor lies above that one. */
export function requireFloorAbove({ connection }: Stair, floors: readonly Floor[]): void {
  const startFloor = floors.find((floor) => floor.id === connection.fromFloorId)
  requireRule(
    startFloor !== undefined && floorAboveOf(floors, startFloor) !== undefined,
    'stair/floor-above',
    'A stair must start on a floor that has a floor above it',
  )
}
