import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, houseWalls } from '../bay/bay-house-test-support'
import { SAMPLE_WINDOW, sampleBoxBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import { createWall } from '../model/factories'
import type { Wall } from '../model/types'
import { deriveSceneGraph } from './scene-graph'

const HOUSE_WALL_THICKNESS_MM = 150
const BLANK_FACET = {}

/** The box bay of 1800 by 900 whose west side stands on the line x = 3100 south of the wall. */
const BOX_BAY = sampleBoxBay({ side: 'negative', position: 4000, depth: 900 })

/** A wall that runs south from the south wall along the west side of `BOX_BAY`. */
function wingOfThickness(thickness: number): Wall {
  return createWall({ x: 3100, y: 0 }, { x: 3100, y: -900 }, { id: 'wing', thickness })
}

function windowDepths(bays: readonly Bay[], extraWalls: readonly Wall[] = []) {
  const floor = houseFloor(bays, { walls: [...houseWalls(), ...extraWalls] })
  const { openings } = deriveSceneGraph(houseProject(floor))
  return new Map(openings.map(({ id, hostThickness }) => [id, hostThickness]))
}

describe('the depth of a bay window in a side that a drawn wall runs along', () => {
  it('is the thickness of that wall when it is thicker than the walls of the bay', () => {
    const depths = windowDepths([BOX_BAY], [wingOfThickness(316)])

    expect(depths.get('opening:bay:bay-1:window:0')).toBe(316)
  })

  it('stays the thickness of the walls of the bay when the drawn wall is thinner', () => {
    const depths = windowDepths([BOX_BAY], [wingOfThickness(100)])

    expect(depths.get('opening:bay:bay-1:window:0')).toBe(HOUSE_WALL_THICKNESS_MM)
  })

  it('is the thickness of the walls of the bay on the side that no drawn wall runs along', () => {
    const depths = windowDepths([BOX_BAY], [wingOfThickness(316)])

    expect(depths.get('opening:bay:bay-1:window:1')).toBe(HOUSE_WALL_THICKNESS_MM)
    expect(depths.get('opening:bay:bay-1:window:2')).toBe(HOUSE_WALL_THICKNESS_MM)
  })
})

describe('the depth of a window in the side that two box bays of unequal wall thickness share', () => {
  // Each bay is 1800 wide and they touch at 2900. The shared side stands on the facet of the
  // first bay in the record, and the first bay has no window in it.
  const window = { window: { ...SAMPLE_WINDOW } }
  const west = (thickness: number): Bay =>
    sampleBoxBay({
      id: 'west-bay',
      side: 'negative',
      position: 2000,
      wallThickness: thickness,
      facets: [window, window, BLANK_FACET],
    })
  const east = (thickness: number): Bay =>
    sampleBoxBay({ id: 'east-bay', side: 'negative', position: 3800, wallThickness: thickness })

  it.each([
    { label: 'thicker than', first: 300, later: 100 },
    { label: 'thinner than', first: 100, later: 300 },
  ])('is the thickness of the first bay when the later bay is $label it', ({ first, later }) => {
    const depths = windowDepths([west(first), east(later)])

    expect(depths.get('opening:bay:east-bay:window:0')).toBe(first)
    expect(depths.get('opening:bay:east-bay:window:1')).toBe(later)
  })
})
