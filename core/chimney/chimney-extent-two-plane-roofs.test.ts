import { describe, expect, it } from 'vitest'
import { createChimney, createFloor } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Chimney, Floor } from '../model/types'
import {
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_PLATE_HEIGHT_MM,
  MANSARD_UPPER_PITCH,
  mansardDeckRoof,
  mansardRoof,
} from '../roof/two-plane-roof-samples-test-support'
import { chimneyExtent } from './chimney-extent'
import { roofHeightQueryFor } from './roof-height-query'

/*
 * The sample mansard is 10 m by 8 m with its plate 3000 mm up, a break 2000 mm above the plate, a
 * lower pitch of 2, and an upper pitch of 0.5. The lower slope runs 2000 / 2 = 1000 mm in from each
 * eave, so the break lines lie 1000 mm inside the outline.
 *
 * The stack stands at (5000, 2500), 600 mm wide along x and 400 mm deep along y, so its corners
 * lie at x = 4700 and 5300 and at y = 2300 and 2700. That is south of the middle of the roof, so
 * the south plane is the lowest one over every sample, and 1500 mm or more in from the break line
 * of the south side, so it stands in the break and not on the lower slope.
 *
 *   Deck: the deck is level at 3000 + 2000 = 5000 mm over the whole footprint, so the top of the
 *   stack is 5000 + 900 = 5900 mm.
 *
 *   Upper plane: the south plane rises 0.5 per mm in from its break line at y = 1000, so it is
 *   3000 + 2000 + 0.5 * (y - 1000) high. Its highest sample is the corners at y = 2700:
 *   5000 + 0.5 * 1700 = 5850 mm, so the top is 5850 + 900 = 6750 mm. The center (y = 2500) gives
 *   5750 mm and the corners at y = 2300 give 5650 mm. The east and west planes are higher there
 *   (6850 mm at the corners), so they do not lower it.
 *
 *   The lower pitch would give 3000 + 2 * 2700 = 8400 mm at the highest corner, so a stack that
 *   followed the lower slope would end at 9300 mm.
 */
const GROUND = 'floor-ground'
const STACK_X_MM = 5000
const STACK_Y_MM = 2500
const STACK_HEIGHT_ABOVE_ROOF_MM = 900
const SOUTH_BREAK_LINE_Y_MM = 1000
const HIGHEST_CORNER_Y_MM = 2700
const DECK_TOP_MM = 5900
const UPPER_PLANE_TOP_MM = 6750

function groundFloorWith(roof: Roof): Floor {
  return { ...createFloor('Ground', { id: GROUND, elevation: 0 }), roofs: [roof] }
}

function stack(): Chimney {
  return createChimney({
    id: 'stack',
    position: { x: STACK_X_MM, y: STACK_Y_MM },
    width: 600,
    depth: 400,
    baseFloorId: GROUND,
    heightAboveRoof: STACK_HEIGHT_ABOVE_ROOF_MM,
  })
}

function topOfStackThrough(roof: Roof): number {
  const floors = [groundFloorWith(roof)]
  const extent = chimneyExtent(stack(), {
    floors,
    gradeElevation: 0,
    roofHeightAt: roofHeightQueryFor({ floors }),
  })
  expect(extent.roofOver).toBe(true)
  return extent.topWorld
}

describe('the top of a chimney stack through a roof with a break', () => {
  it('stands the height above the deck of a mansard', () => {
    expect(MANSARD_PLATE_HEIGHT_MM + MANSARD_BREAK_HEIGHT_MM + STACK_HEIGHT_ABOVE_ROOF_MM).toBe(
      DECK_TOP_MM,
    )

    expect(topOfStackThrough(mansardDeckRoof())).toBe(DECK_TOP_MM)
  })

  it('stands the height above the upper plane at its highest corner, not above the lower slope', () => {
    const upperPlaneAtHighestCorner =
      MANSARD_PLATE_HEIGHT_MM +
      MANSARD_BREAK_HEIGHT_MM +
      MANSARD_UPPER_PITCH * (HIGHEST_CORNER_Y_MM - SOUTH_BREAK_LINE_Y_MM)
    expect(upperPlaneAtHighestCorner + STACK_HEIGHT_ABOVE_ROOF_MM).toBe(UPPER_PLANE_TOP_MM)

    expect(topOfStackThrough(mansardRoof())).toBe(UPPER_PLANE_TOP_MM)
  })
})
