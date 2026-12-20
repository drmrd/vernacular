import { describe, expect, it } from 'vitest'
import { sidesAgainstWalls } from './sides-against-walls'
import {
  GROUND_FLOOR_ID,
  at,
  blockWalls,
  groundFloor,
  projectOf,
  roofOver,
  twoStoryBlock,
  upperFloor,
} from './sides-against-walls-test-support'

// A wing east of the block, from y = south to y = north; its west side runs along the east face of
// the upper wall, whose face reaches y = 0 and y = 6000, and is edge-3.
function wingBetween(south: number, north: number) {
  return roofOver([at(8000, south), at(12000, south), at(12000, north), at(8000, north)])
}
const WING_WEST = 'edge-3'

describe('how far a side may run past the end of the wall face', () => {
  it.each([
    ['past the south end', -0.9, 4000],
    ['past the north end', 2000, 6000.9],
  ])('finds the west side when it runs 0.9 mm %s', (_description, south, north) => {
    const roof = wingBetween(south, north)

    expect(sidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roof)).toEqual([WING_WEST])
  })

  it.each([
    ['past the south end', -2, 4000],
    ['past the north end', 2000, 6002],
  ])('finds nothing when the west side runs 2 mm %s', (_description, south, north) => {
    const roof = wingBetween(south, north)

    expect(sidesAgainstWalls(twoStoryBlock(), GROUND_FLOOR_ID, roof)).toEqual([])
  })
})

describe('how wide a gap between two walls in line a side may cross', () => {
  function projectWithGap(gapMm: number) {
    const gap = [
      [100, 2000],
      [2000 + gapMm, 5900],
    ] as const
    return projectOf(groundFloor(), upperFloor(blockWalls('upper', gap)))
  }

  it('finds the west side across a gap of 0.9 mm', () => {
    expect(sidesAgainstWalls(projectWithGap(0.9), GROUND_FLOOR_ID, wingBetween(0, 4000))).toEqual([
      WING_WEST,
    ])
  })

  it('finds nothing across a gap of 2 mm', () => {
    expect(sidesAgainstWalls(projectWithGap(2), GROUND_FLOOR_ID, wingBetween(0, 4000))).toEqual([])
  })
})
