import { describe, expect, it } from 'vitest'
import { createFloor, DEFAULT_FLOOR_SLAB_THICKNESS_MM, floorSlabThickness } from '../../core'
import { floorStructureDepthOverFloorBelow } from './floor-slab'

describe('floorSlabThickness', () => {
  it('is the single read point that returns the placeholder slab thickness', () => {
    expect(floorSlabThickness()).toBe(DEFAULT_FLOOR_SLAB_THICKNESS_MM)
  })

  it('places the slab thickness at a positive, finite value', () => {
    expect(Number.isFinite(floorSlabThickness())).toBe(true)
    expect(floorSlabThickness()).toBeGreaterThan(0)
  })
})

function story(id: string, elevation: number, defaultCeilingHeight = 2438) {
  return createFloor(id, { id, elevation, defaultCeilingHeight })
}

describe('floorStructureDepthOverFloorBelow', () => {
  it('fills from the ceiling of the story below up to the floor', () => {
    const upper = story('upper', 3000)

    expect(floorStructureDepthOverFloorBelow([story('ground', 0), upper], upper)).toBe(562)
  })

  it('is undefined for the lowest floor', () => {
    const ground = story('ground', 0)

    expect(
      floorStructureDepthOverFloorBelow([ground, story('upper', 3000)], ground),
    ).toBeUndefined()
  })

  it.each([
    { room: 'leaves 50 mm', elevation: 2488, depth: 50 },
    { room: 'leaves only 49 mm', elevation: 2487, depth: 250 },
    { room: 'reaches below the ceiling under it', elevation: 2338, depth: 250 },
  ])('is $depth when the floor $room', ({ elevation, depth }) => {
    const upper = story('upper', elevation)

    expect(floorStructureDepthOverFloorBelow([story('ground', 0), upper], upper)).toBe(depth)
  })

  it('is 50, not the placeholder, when rounding leaves the gap just under 50 mm', () => {
    // 1 inch up, a 92 inch ceiling, then 50 mm: in binary the gap comes out just under 50.
    const upper = story('upper', 2412.2)

    expect(floorStructureDepthOverFloorBelow([story('ground', 25.4, 2336.8), upper], upper)).toBe(
      50,
    )
  })

  it('works the same over a basement below elevation zero', () => {
    const ground = story('ground', 0)

    expect(
      floorStructureDepthOverFloorBelow([story('basement', -2700, 2100), ground], ground),
    ).toBe(600)
  })

  it('follows the nearest floor below, whatever the array order', () => {
    const upper = story('upper', 3000)
    const ground = story('ground', 0)
    const floors = [upper, story('basement', -3000, 2100), ground]

    expect(floorStructureDepthOverFloorBelow(floors, upper)).toBe(562)
    expect(floorStructureDepthOverFloorBelow(floors, ground)).toBe(900)
  })
})
