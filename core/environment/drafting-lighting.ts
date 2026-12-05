import type { PlanDirection } from '../scene/front-direction'
import { NEUTRAL_REFERENCE_WHITE } from './color-check'
import type { EnvironmentLighting } from './environment-lighting'
import { DEFAULT_CLOUD_COVER } from './sky-model'
import { NEUTRAL_DOME_SPHERICAL_HARMONICS } from './spherical-harmonics'

/**
 * The direct level of the drafting key light, held below `COLOR_CHECK_SUN_LEVEL` so the white
 * dome carries most of the light. Provisional until the drafting look is frozen.
 */
export const DRAFTING_KEY_LIGHT_LEVEL = 0.5

const EIGHTH_TURN_DIVISOR = 4

/** How far above the horizon the drafting key light is aimed, in radians (45 degrees). */
export const DRAFTING_KEY_LIGHT_ELEVATION_RADIANS = Math.PI / EIGHTH_TURN_DIVISOR

/**
 * The lighting for the drafting view style: the neutral white dome plus a weak white key light
 * aimed from the front of the plan, raised to `DRAFTING_KEY_LIGHT_ELEVATION_RADIANS`. It depends
 * on no site, date, or weather, and reuses the daylight lighting record so drafting is one
 * configuration of the same provider. The plan direction maps to world axes as in
 * `sunWorldDirection` (ADR-0139): plan +x to world +X, plan +y to world -Z.
 *
 * @param front Unit plan direction the key light comes from.
 */
export function draftingLighting(front: PlanDirection): EnvironmentLighting {
  const horizontalReach = Math.cos(DRAFTING_KEY_LIGHT_ELEVATION_RADIANS)
  return {
    sunDirection: {
      x: horizontalReach * front.x,
      y: Math.sin(DRAFTING_KEY_LIGHT_ELEVATION_RADIANS),
      z: -horizontalReach * front.y,
    },
    sunColor: NEUTRAL_REFERENCE_WHITE,
    skyColor: NEUTRAL_REFERENCE_WHITE,
    sunLevel: DRAFTING_KEY_LIGHT_LEVEL,
    cloudCover: DEFAULT_CLOUD_COVER,
    skyAmbient: NEUTRAL_DOME_SPHERICAL_HARMONICS,
  }
}
