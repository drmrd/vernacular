import { floorAbove } from './floor-above'
import type { Floor } from './types'

/** From `floor` up to `above`, the floor above it. */
export function storyHeightUpTo(floor: Floor, above: Floor): number {
  return above.elevation - floor.elevation
}

/** From `floor` up to the next higher floor. Undefined where no floor is above. */
export function storyHeightOf(floors: readonly Floor[], floor: Floor): number | undefined {
  const above = floorAbove(floors, floor)
  return above && storyHeightUpTo(floor, above)
}

/**
 * The floors with the story of `floor` made `shift` taller, the list order kept. The floors on the
 * far side of that story from elevation 0 move: those above it, or, under a floor below
 * elevation 0, that floor with the ones level with it and under it.
 */
export function floorsWithStoryShifted(
  floors: readonly Floor[],
  floor: Floor,
  shift: number,
): Floor[] {
  const isBelowZero = floor.elevation < 0
  const difference = isBelowZero ? -shift : shift
  return floors.map((candidate) => {
    const moves = isBelowZero
      ? candidate.elevation <= floor.elevation
      : candidate.elevation > floor.elevation
    return moves ? { ...candidate, elevation: candidate.elevation + difference } : candidate
  })
}
