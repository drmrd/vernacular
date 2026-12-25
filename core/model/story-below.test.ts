import { describe, expect, it } from 'vitest'

import { createFloor } from './factories'
import { standsOverStory } from './story-below'
import type { Floor } from './types'

const CEILING_MM = 2400

const floorAt = (elevation: number, defaultCeilingHeight = CEILING_MM): Floor =>
  createFloor(`at ${elevation}`, { id: `at-${elevation}`, elevation, defaultCeilingHeight })

/** Whether the last of the floors at these elevations stands over one of the others. */
const lastStandsOverStory = (elevations: readonly number[], gradeElevation = 0): boolean => {
  const floors = elevations.map((elevation) => floorAt(elevation))
  return standsOverStory(floors, floors.at(-1)!, gradeElevation)
}

describe('standsOverStory', () => {
  it.each([
    { floor: 'the only floor', elevations: [0], expected: false },
    { floor: 'a second story', elevations: [0, 3000], expected: true },
    { floor: 'the lowest of two floors', elevations: [3000, 0], expected: false },
    { floor: 'the higher half of a split level', elevations: [0, 1400], expected: false },
    { floor: 'a floor three quarters of a ceiling up', elevations: [0, 1800], expected: true },
    { floor: 'a floor just short of that', elevations: [0, 1799], expected: false },
    { floor: 'a third story', elevations: [0, 3000, 6000], expected: true },
    { floor: 'a split level over the story below it', elevations: [0, 3000, 4400], expected: true },
  ])('is $expected for $floor', ({ elevations, expected }) => {
    expect(lastStandsOverStory(elevations)).toBe(expected)
  })

  it.each([
    { share: 'exactly half', lower: -1200, expected: false },
    { share: 'just over half', lower: -1199, expected: true },
  ])('is $expected over a floor with $share of its ceiling above grade', ({ lower, expected }) => {
    expect(lastStandsOverStory([lower, 1800])).toBe(expected)
  })

  it('measures how far the lower floor stands above ground from the grade', () => {
    expect(lastStandsOverStory([0, 3000], -500)).toBe(true)
    expect(lastStandsOverStory([0, 3000], 1400)).toBe(false)
  })

  it('takes the ceiling height of the lower floor, not of the floor above it', () => {
    const basement = floorAt(-2400, 2200)
    const ground = floorAt(0, 6000)

    expect(standsOverStory([basement, ground], ground, -500)).toBe(false)
  })

  it('measures the rise to the floor above with the ceiling height of the lower floor', () => {
    const lower = floorAt(0, 2400)
    const upper = floorAt(3000, 6000)

    expect(standsOverStory([lower, upper], upper, 0)).toBe(true)
  })

  it('does not depend on the order of the floors in the list', () => {
    const lower = floorAt(0)
    const upper = floorAt(3000)

    expect(standsOverStory([upper, lower], upper, 0)).toBe(true)
    expect(standsOverStory([upper, lower], lower, 0)).toBe(false)
  })
})
