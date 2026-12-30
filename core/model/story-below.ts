import type { Floor } from './types'

/** A floor stands above ground when more than this part of its ceiling height is above grade. */
const ABOVE_GROUND_FRACTION = 0.5

/** A floor lies under another that is at least this part of its ceiling height higher. */
const STORY_RISE_FRACTION = 0.75

function standsAboveGround(floor: Floor, gradeElevation: number): boolean {
  const heightAboveGrade = floor.elevation + floor.defaultCeilingHeight - gradeElevation
  return heightAboveGrade > ABOVE_GROUND_FRACTION * floor.defaultCeilingHeight
}

function liesUnder(lower: Floor, floor: Floor): boolean {
  return floor.elevation - lower.elevation >= STORY_RISE_FRACTION * lower.defaultCeilingHeight
}

/** Whether a floor that starts at or above grade lies under `floor`, so not only basements do. */
export function standsOverFloorFromGrade(
  floors: readonly Floor[],
  floor: Floor,
  gradeElevation: number,
): boolean {
  return floors.some(
    (candidate) => liesUnder(candidate, floor) && candidate.elevation >= gradeElevation,
  )
}

/** Whether a floor that stands above ground lies under `floor`, by the two fractions above. */
export function standsOverStory(
  floors: readonly Floor[],
  floor: Floor,
  gradeElevation: number,
): boolean {
  return floors.some(
    (candidate) => liesUnder(candidate, floor) && standsAboveGround(candidate, gradeElevation),
  )
}
