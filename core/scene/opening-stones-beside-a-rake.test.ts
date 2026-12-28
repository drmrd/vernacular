import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject } from '../bay/bay-house-test-support'
import { openingStoneStatesOfGraph } from '../index'
import type { OpeningStone } from '../index'
import type { Roof } from '../model/roof'
import {
  graphOf,
  roofAt,
  stateOf,
  stoneStory,
  windowWith,
  withGables,
} from './opening-stones-test-support'

/** Gables east and west, so the top of the east wall rises from each end to the middle at 3000. */
function gableEnd(plateHeight: number, pitch = 0.5): Roof {
  return withGables(roofAt(plateHeight, pitch), ['roof-east', 'roof-west'])
}

/**
 * The stones of the sample window on the east wall. It is 1000 wide, so its lintel reaches 600 to
 * each side of the position, and from 500 to 600 it rests on the wall.
 */
function stonesOnTheEastWall(roof: Roof, position: number): readonly OpeningStone[] {
  const openings = [windowWith({ hostWallId: 'east', position })]
  const house = houseProject(houseFloor([], { openings, roofs: [roof] }))
  return stateOf(openingStoneStatesOfGraph(graphOf(house), stoneStory())).stones
}

const tenths = (value: number) => Number(value.toFixed(1))

/** The stretches in order, those that touch or lie over each other joined, to a tenth. */
function joined(stretches: NonNullable<OpeningStone['underRoof']>): number[][] {
  const result: number[][] = []
  for (const { min, max } of [...stretches].sort((a, b) => a.min - b.min)) {
    const last = result.at(-1)
    if (last && min <= last[1]! + 0.1) last[1] = Math.max(last[1]!, tenths(max))
    else result.push([tenths(min), tenths(max)])
  }
  return result
}

const partsOf = (stones: readonly OpeningStone[]) => stones.map(({ part }) => part)

describe('a lintel of which less than half would remain at the low end of a rake', () => {
  it.each([
    {
      where: 'at the start of the lintel',
      roof: gableEnd(1680),
      position: 1600,
      along: [-557, 600],
      underRoof: [[-557, -547]],
    },
    {
      where: 'at the end of the lintel',
      roof: gableEnd(1680),
      position: 4400,
      along: [-600, 557],
      underRoof: [[547, 557]],
    },
    {
      where: 'by a little under a steeper rake',
      roof: gableEnd(1200, 1),
      position: 1600,
      along: [-598.5, 600],
      underRoof: [[-598.5, -593.5]],
    },
    {
      where: 'almost up to the jamb',
      roof: gableEnd(1653),
      position: 1600,
      along: [-503, 600],
      underRoof: [[-503, -493]],
    },
    {
      where: 'at both ends under the peak of a gable',
      roof: gableEnd(980),
      position: 3000,
      along: [-557, 557],
      underRoof: [
        [-557, -547],
        [547, 557],
      ],
    },
  ])(
    'ends where half of it remains, $where',
    ({ roof, position, along: [min, max], underRoof }) => {
      const stones = stonesOnTheEastWall(roof, position)

      expect(partsOf(stones)).toEqual(['sill', 'lintel'])
      const lintel = stones[1]!
      expect([lintel.along.min, lintel.along.max].map(tenths)).toEqual([min, max])
      expect([lintel.up.min, lintel.up.max].map(tenths)).toEqual([2100, 2201.5])
      expect(joined(lintel.underRoof ?? [])).toEqual(underRoof)
    },
  )

  it('is left out where half of it remains only inside the jamb', () => {
    // Half remains from 497 before the middle of the window, 3 inside its jamb.
    expect(partsOf(stonesOnTheEastWall(gableEnd(1650), 1600))).toEqual(['sill'])
  })
})

describe('a sill of which less than half would remain at the low end of a rake', () => {
  it('is left out, although half of it remains over the whole window', () => {
    expect(stonesOnTheEastWall(gableEnd(300), 1600)).toEqual([])
  })
})
