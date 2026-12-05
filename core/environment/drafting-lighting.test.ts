import { describe, expect, it } from 'vitest'
import type { PlanDirection } from '../scene/front-direction'
import { COLOR_CHECK_SUN_LEVEL, NEUTRAL_REFERENCE_WHITE } from './color-check'
import {
  DRAFTING_KEY_LIGHT_ELEVATION_RADIANS,
  DRAFTING_KEY_LIGHT_LEVEL,
  draftingLighting,
} from './drafting-lighting'
import { NEUTRAL_DOME_SPHERICAL_HARMONICS } from './spherical-harmonics'

const COMPONENT_DECIMAL_PLACES = 9

// Plan +x maps to world +X and plan +y to world -Z (ADR-0139), the mapping the
// sun direction uses for the site's plan-up heading.
const FRONT_TO_HORIZONTAL_WORLD_DIRECTION: ReadonlyArray<{
  readonly name: string
  readonly front: PlanDirection
  readonly worldX: number
  readonly worldZ: number
}> = [
  { name: 'plan +x', front: { x: 1, y: 0 }, worldX: 1, worldZ: 0 },
  { name: 'plan +y', front: { x: 0, y: 1 }, worldX: 0, worldZ: -1 },
  { name: 'plan -x', front: { x: -1, y: 0 }, worldX: -1, worldZ: 0 },
  { name: 'plan -y', front: { x: 0, y: -1 }, worldX: 0, worldZ: 1 },
]

describe('draftingLighting', () => {
  const front = { x: 0, y: 1 }

  it('lights the sky with the neutral white dome', () => {
    const lighting = draftingLighting(front)

    expect(lighting.skyAmbient).toEqual(NEUTRAL_DOME_SPHERICAL_HARMONICS)
  })

  it('colors the key light neutral white', () => {
    expect(draftingLighting(front).sunColor).toEqual(NEUTRAL_REFERENCE_WHITE)
  })

  it('sets the key light to the drafting key light level, weaker than the color check sun', () => {
    const { sunLevel } = draftingLighting(front)

    expect(sunLevel).toBe(DRAFTING_KEY_LIGHT_LEVEL)
    expect(sunLevel).toBeGreaterThan(0)
    expect(sunLevel).toBeLessThan(COLOR_CHECK_SUN_LEVEL)
  })

  it('holds the key light at the weakest 0.05 step that keeps the darkest paint corner 0.01 apart', () => {
    expect(DRAFTING_KEY_LIGHT_LEVEL).toBe(0.75)
  })

  it.each(FRONT_TO_HORIZONTAL_WORLD_DIRECTION)(
    'aims the key light from the front when the front is $name',
    ({ front: planFront, worldX, worldZ }) => {
      const { sunDirection } = draftingLighting(planFront)
      const horizontalReach = Math.cos(DRAFTING_KEY_LIGHT_ELEVATION_RADIANS)

      expect(sunDirection.x).toBeCloseTo(worldX * horizontalReach, COMPONENT_DECIMAL_PLACES)
      expect(sunDirection.y).toBeCloseTo(
        Math.sin(DRAFTING_KEY_LIGHT_ELEVATION_RADIANS),
        COMPONENT_DECIMAL_PLACES,
      )
      expect(sunDirection.z).toBeCloseTo(worldZ * horizontalReach, COMPONENT_DECIMAL_PLACES)
    },
  )

  it.each(FRONT_TO_HORIZONTAL_WORLD_DIRECTION)(
    'keeps the key light direction a unit vector when the front is $name',
    ({ front: planFront }) => {
      const { x, y, z } = draftingLighting(planFront).sunDirection

      expect(Math.hypot(x, y, z)).toBeCloseTo(1, COMPONENT_DECIMAL_PLACES)
    },
  )
})
