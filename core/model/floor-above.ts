import type { Floor } from './types'

/** The id of the floor with the lowest elevation above `floor`, the first in the list on a tie. */
export function floorAboveOf(floors: readonly Floor[], floor: Floor): string | undefined {
  const higher = floors.filter((candidate) => candidate.elevation > floor.elevation)
  const lowestElevation = Math.min(...higher.map((candidate) => candidate.elevation))
  return higher.find((candidate) => candidate.elevation === lowestElevation)?.id
}
