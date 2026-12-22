import type { Porch, PorchRoof } from '../../core'
import { lShapedPorch, roofedSouthWallPorch, sceneOf } from './porch-harness-fixtures'
import { roomHipRoof } from './roof-harness-fixtures'

// Mansard porch scenes for the render harness. Both stand against the south wall of the room of
// the roof fixtures, under the hip roof of that room, and give the porch roof a profile.

const PORCH_LEFT_MM = 1000
const PORCH_WIDTH_MM = 4000
const PORCH_DEPTH_MM = 2400
const LOWER_PITCH = 3
/** Small enough that the steep lower skirt starts at the beam of the porch. */
const OVERHANG_MM = 60
const DECK_BREAK_HEIGHT_MM = 600
const WRAP_BREAK_HEIGHT_MM = 450
const WRAP_UPPER_PITCH = 0.25
/** Low enough that the porch roof meets the walls below the eave of the hip roof over the room. */
const WRAP_PLATE_HEIGHT_MM = 2000

function mansardRoof(breakHeight: number, pitchAbove: number): PorchRoof {
  return {
    pitch: LOWER_PITCH,
    overhang: OVERHANG_MM,
    profile: { breaks: [{ height: breakHeight, pitchAbove }] },
  }
}

/** A porch 4000 mm wide whose mansard roof has a flat deck above its break, beside the room roof. */
function mansardPorchWithADeck(): Porch {
  return {
    ...roofedSouthWallPorch(PORCH_LEFT_MM, PORCH_WIDTH_MM, PORCH_DEPTH_MM),
    roof: mansardRoof(DECK_BREAK_HEIGHT_MM, 0),
  }
}

/** The wrap-around porch whose upper planes turn the corner and run on into the room roof. */
export function mansardWrapAroundPorch(): Porch {
  return {
    ...lShapedPorch(),
    plateHeight: WRAP_PLATE_HEIGHT_MM,
    roof: mansardRoof(WRAP_BREAK_HEIGHT_MM, WRAP_UPPER_PITCH),
  }
}

/** The mansard porch fixtures, spread into `HARNESS_FIXTURES`. */
export const PORCH_MANSARD_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-mansard': sceneOf(mansardPorchWithADeck(), [roomHipRoof()]),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-mansard-wrap-around': sceneOf(mansardWrapAroundPorch(), [roomHipRoof()]),
} as const
