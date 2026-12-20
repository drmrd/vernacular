import { describe, expect, it } from 'vitest'
import { createOpening } from '../model/factories'
import type { Floor, Opening } from '../model/types'
import { expandBays } from './bay-expansion'
import { houseFloor, southBay } from './bay-house-test-support'

/** A door on the south wall, 900 wide, centered at `position`. The bay stands from 2800 to 5200. */
function doorAt(position: number, id = 'door-1'): Opening {
  return createOpening({ id, type: 'door', hostWallId: 'south', position, width: 900 })
}

function withOpenings(floor: Floor, openings: Opening[]): Floor {
  return { ...floor, openings }
}

describe('expandBays after an edit to the openings of a floor', () => {
  const floor = houseFloor([southBay()])
  const expansion = expandBays(floor)

  it('gives the same object when an opening is added clear of the bay', () => {
    expect(expandBays(withOpenings(floor, [doorAt(6500)]))).toBe(expansion)
  })

  it('gives the same object when an opening is moved but stays clear of the bay', () => {
    const added = withOpenings(floor, [doorAt(6500)])
    expandBays(added)

    expect(expandBays(withOpenings(added, [doorAt(1500)]))).toBe(expansion)
    expect(expandBays(withOpenings(added, [doorAt(1500), doorAt(7200, 'door-2')]))).toBe(expansion)
  })

  it('gives the same object when an opening touches the bay', () => {
    expect(expandBays(withOpenings(floor, [doorAt(5650)]))).toBe(expansion)
  })

  it('gives the same object when only the name of the floor changes', () => {
    const renamed: Floor = { ...floor, name: 'Renamed' }

    expect(expandBays(renamed)).toBe(expansion)
  })

  it('gives a new result that sets the bay aside when an opening moves onto it', () => {
    const covered = expandBays(withOpenings(floor, [doorAt(4000)]))

    expect(covered).not.toBe(expansion)
    expect(covered.setAsideBayIds).toEqual(['bay-1'])
    expect(covered.walls).toEqual([])
  })

  it('draws the bay again when that opening moves away', () => {
    const covered = withOpenings(floor, [doorAt(4000)])
    expandBays(covered)

    const clear = expandBays(withOpenings(covered, [doorAt(6500)]))

    expect(clear.setAsideBayIds).toEqual([])
    expect(clear.walls).toHaveLength(3)
    expect(clear).toEqual(expansion)
  })
})
