import { describe, expect, it } from 'vitest'
import type { GableEndWall } from './gable-end-walls'
import {
  expectPieces,
  type PieceSpec,
  wallOn,
  wallsOf,
} from './joined-gable-end-walls-test-support'
import { oneStory } from './joined-roof-samples-test-support'
import { crossWingRoof, gambrelRoof } from './two-plane-roof-samples-test-support'

/*
 * The north gable wall of the wing runs from (8000, y) to (2000, y). Its top rises at pitch 1 from
 * the plate at 3000 to the wing ridge at 6000, 3000 mm along, and falls again. The upper south
 * plane of the gambrel stands at 5000 + (y - 1000) / 2, level along the wall.
 *
 * At y = 2000 the upper plane is at 5500. The top passes 5500 at 2500 mm and 3500 mm along, so a
 * triangle 1000 mm wide and 500 mm high shows. At y = 3500 the upper plane is at 6250, above the
 * wing ridge, so nothing shows.
 */
const NORTH_Y_WITH_THE_RIDGE_SHOWING_MM = 2000
const NORTH_Y_UNDER_THE_UPPER_PLANE_MM = 3500
const WALL_ABOVE_THE_UPPER_PLANE: PieceSpec[] = [
  [2500, 3000, 5500, 6000, 5500, 5500],
  [3000, 3500, 6000, 5500, 5500, 5500],
]
const WALL_AREA_MM2 = (1000 * 500) / 2

function wallArea({ pieces }: GableEndWall): number {
  return pieces.reduce((sum, piece) => {
    const heightAtFrom = piece.topAtFrom - piece.bottomAtFrom
    const heightAtTo = piece.topAtTo - piece.bottomAtTo
    return sum + ((piece.toMm - piece.fromMm) * (heightAtFrom + heightAtTo)) / 2
  }, 0)
}

/** The gable-end walls of a wing that runs into a gambrel as far as the given y. */
function wingWallsTo(northY: number): GableEndWall[] {
  const wing = crossWingRoof({ northY })
  return wallsOf(oneStory([gambrelRoof(), wing]), wing.id)
}

describe('the north gable wall of a wing that ends inside a gambrel, past its break', () => {
  it('keeps the part that shows above the upper plane', () => {
    const north = wallOn(wingWallsTo(NORTH_Y_WITH_THE_RIDGE_SHOWING_MM), 'north')

    expectPieces(north, WALL_ABOVE_THE_UPPER_PLANE)
    expect(wallArea(north)).toBeCloseTo(WALL_AREA_MM2)
  })

  it('leaves no north wall when the upper plane is above the wing ridge', () => {
    const walls = wingWallsTo(NORTH_Y_UNDER_THE_UPPER_PLANE_MM)

    expect(walls.map(({ edgeId }) => edgeId)).toEqual(['south'])
  })
})
