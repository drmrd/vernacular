import { describe, expect, it } from 'vitest'
import { sidesAgainstWalls } from './sides-against-walls'
import {
  GROUND_FLOOR_ID,
  UPPER_WALL_TOP_MM,
  at,
  blockWalls,
  groundFloor,
  projectOf,
  ringOfWalls,
  roofOver,
  southWall,
  annexFloor,
  tallHallFloor,
  topFloor,
  upperFloor,
} from './sides-against-walls-test-support'

// The canted bay of a block 0..8000 by 0..6000: back left, front left, front right, back right.
// The back side, from (2800,0) to (400,0), is edge-3.
const BAY = [at(400, 0), at(1000, -600), at(2200, -600), at(2800, 0)]
const BAY_BACK = 'edge-3'
const SOUTH_WALL_WEST_END_MM = 1600
const SOUTH_WALL_EAST_END_MM = 7900

// The upper story is set back to y = 3000, so no upper wall stands beside the bay.
const setBackWalls = () =>
  ringOfWalls('upper', [at(100, 3000), at(7900, 3000), at(7900, 5900), at(100, 5900)])

describe('the floors whose walls count against a roof on the ground floor', () => {
  it('finds nothing when the floor above is set back and only the floor above that has a wall beside the roof', () => {
    const project = projectOf(
      groundFloor(),
      upperFloor(setBackWalls()),
      topFloor(blockWalls('top')),
    )

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roofOver(BAY))).toEqual([])
  })

  it('finds nothing when the floor above has a wall along part of the side and the floor above that the rest', () => {
    const project = projectOf(
      groundFloor(),
      upperFloor([southWall('upper-south', 100, SOUTH_WALL_WEST_END_MM)]),
      topFloor([southWall('top-south', SOUTH_WALL_WEST_END_MM, SOUTH_WALL_EAST_END_MM)]),
    )

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roofOver(BAY))).toEqual([])
  })

  it('finds the side along a wall of the second floor above when the plate reaches the top of the floor between', () => {
    const project = projectOf(
      groundFloor(),
      upperFloor(setBackWalls()),
      topFloor(blockWalls('top')),
    )
    const roof = { ...roofOver(BAY), plateHeight: UPPER_WALL_TOP_MM }

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roof)).toEqual([BAY_BACK])
  })

  it('counts the walls of every floor at the elevation of the lowest floor above, end to end', () => {
    const project = projectOf(
      groundFloor(),
      upperFloor([southWall('upper-south', 100, SOUTH_WALL_WEST_END_MM)]),
      annexFloor([southWall('annex-south', SOUTH_WALL_WEST_END_MM, SOUTH_WALL_EAST_END_MM)]),
    )

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roofOver(BAY))).toEqual([BAY_BACK])
  })

  it('finds nothing when the only wall that stands beside the roof is on another floor at the elevation of the roof itself', () => {
    const project = projectOf(
      groundFloor(),
      tallHallFloor([southWall('hall-south', 100, SOUTH_WALL_EAST_END_MM)]),
    )

    expect(sidesAgainstWalls(project, GROUND_FLOOR_ID, roofOver(BAY))).toEqual([])
  })
})
