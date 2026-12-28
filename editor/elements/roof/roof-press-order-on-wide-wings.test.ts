import { describe, expect, it } from 'vitest'
import type { Roof } from '../../../core'
import { hip, raised } from '../../../core/roof/ends-joining-another-roof-test-support'
import { inTwoPlanes, mainRoof, pressedIn } from './roof-shape-change-test-support'

const WEST_MM = 1000
const WIDTHS_MM = [7600, 8000, 9000, 10000]
const SOUTH_SIDES_MM = [-1000, -2000, -3000]
const NORTH_SIDES_MM = [4800, 5100, 5400, 5700]
const PLATE_RISES_MM = [0, 300, 600, 900, 1200]

/** Every wing of the grid that is wider than it is deep, each south, north, and plate height. */
function wideWings(): Roof[] {
  return WIDTHS_MM.flatMap((width) =>
    SOUTH_SIDES_MM.flatMap((south) =>
      NORTH_SIDES_MM.filter((north) => width > north - south).flatMap((north) =>
        PLATE_RISES_MM.map((rise) =>
          raised(hip('wing', [WEST_MM, south, WEST_MM + width, north]), rise),
        ),
      ),
    ),
  )
}

const PLANS = (['mansard', 'gambrel'] as const).flatMap((shape) =>
  wideWings().map((wing) => [inTwoPlanes(mainRoof(), shape), wing]),
)

describe('"Gable" on a two-plane main roof and on a wide wing', () => {
  it('gives the same two roofs in either order on 400 plans', () => {
    const changedByTheOrder = PLANS.filter((plan) => {
      const mainFirst = pressedIn(plan, [
        ['main', 'gable'],
        ['wing', 'gable'],
      ])
      const wingFirst = pressedIn(plan, [
        ['wing', 'gable'],
        ['main', 'gable'],
      ])
      return JSON.stringify(mainFirst) !== JSON.stringify(wingFirst)
    })

    expect(PLANS).toHaveLength(400)
    expect(changedByTheOrder).toEqual([])
  })
})
