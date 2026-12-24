import { floorAboveOf } from './floor-above'
import type { Floor } from './types'

/** From `floor` up to the next higher floor. Undefined where no floor is above. */
export function storyHeightOf(floors: readonly Floor[], floor: Floor): number | undefined {
  const aboveId = floorAboveOf(floors, floor)
  const above = floors.find((candidate) => candidate.id === aboveId)
  return above && above.elevation - floor.elevation
}

/**
 * The floors with the story of `floor` made `shift` taller, the list order kept. The floors on the
 * far side of that story from ground level move: those above it, or, under a floor below ground,
 * that floor with the ones level with it and under it.
 */
export function floorsWithStoryShifted(
  floors: readonly Floor[],
  floor: Floor,
  shift: number,
): Floor[] {
  const isBelowGround = floor.elevation < 0
  const difference = isBelowGround ? -shift : shift
  return floors.map((candidate) => {
    const moves = isBelowGround
      ? candidate.elevation <= floor.elevation
      : candidate.elevation > floor.elevation
    return moves ? { ...candidate, elevation: candidate.elevation + difference } : candidate
  })
}
