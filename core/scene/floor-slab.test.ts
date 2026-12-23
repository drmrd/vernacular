import { describe, expect, it } from 'vitest'
import {
  createFloor,
  DEFAULT_FLOOR_SLAB_THICKNESS_MM,
  floorSlabThickness,
  floorStructureDepth,
} from '../../core'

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

describe('floorStructureDepth', () => {
  it('fills from the ceiling of the story below up to the floor', () => {
    const floors = [story('ground', 0), story('upper', 3000)]

    expect(floorStructureDepth(floors, 'upper')).toBe(562)
  })

  it('is the placeholder slab thickness for the lowest floor', () => {
    const floors = [story('ground', 0), story('upper', 3000)]

    expect(floorStructureDepth(floors, 'ground')).toBe(250)
  })

  it.each([
    { room: 'leaves 50 mm', elevation: 2488, depth: 50 },
    { room: 'leaves only 49 mm', elevation: 2487, depth: 250 },
    { room: 'reaches below the ceiling under it', elevation: 2338, depth: 250 },
  ])('is $depth when the floor $room', ({ elevation, depth }) => {
    const floors = [story('ground', 0), story('upper', elevation)]

    expect(floorStructureDepth(floors, 'upper')).toBe(depth)
  })

  it('works the same over a basement below elevation zero', () => {
    const floors = [story('basement', -2700, 2100), story('ground', 0)]

    expect(floorStructureDepth(floors, 'ground')).toBe(600)
  })

  it('follows the nearest floor below, whatever the array order', () => {
    const floors = [story('upper', 3000), story('basement', -3000, 2100), story('ground', 0)]

    expect(floorStructureDepth(floors, 'upper')).toBe(562)
    expect(floorStructureDepth(floors, 'ground')).toBe(900)
  })
})
