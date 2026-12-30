import { describe, expect, it } from 'vitest'

import type { Point } from '../model/types'
import { towards } from './mixed-junction-test-support'
import { at, wallOf } from './partition-end-test-support'
import { onlyRoom, spikesAndRepeats } from './room-at-a-wall-step-test-support'
import {
  AREA_TOLERANCE_MM2,
  freeFloorArea,
  headingWithFaceThrough,
  roomAtTheOrigin,
  runsThrough,
  thickWall,
} from './room-outline-at-a-wall-end-test-support'

interface AcrossFromAPartition {
  readonly thickness: number
  /** The heading of a 114 mm partition on the other side of the thick wall from the room. */
  readonly partition: number
  readonly headings: readonly [number, number]
  readonly faces: readonly Point[]
}

// The floor that the walls leave free is no measure for a partition at 90, 270, or 300: the
// drawing has a sliver open beside the slanted end that such a partition gives the thick wall.
describe.each<AcrossFromAPartition>([
  {
    thickness: 610,
    partition: 270,
    headings: [135, 0],
    faces: [at(-224.4, 305), at(0, 305), at(0, 57)],
  },
  {
    thickness: 610,
    partition: 300,
    headings: [135, 0],
    faces: [at(-224.4, 305), at(0, 305), at(0, 57)],
  },
  {
    thickness: 450,
    partition: 270,
    headings: [150, 0],
    faces: [at(-275.7, 225), at(0, 225), at(0, 57)],
  },
  {
    thickness: 610,
    partition: 345,
    headings: [135, 30],
    faces: [at(-224.4, 305), at(0, 305), at(0, 65.8)],
  },
  {
    thickness: 610,
    partition: 15,
    headings: [330, 225],
    faces: [at(-224.4, -305), at(0, -305), at(0, -65.8)],
  },
  {
    thickness: 610,
    partition: 330,
    headings: [135, 30],
    faces: [at(-224.4, 305), at(0, 305), at(0, 65.8)],
  },
  {
    thickness: 450,
    partition: 270,
    headings: [135, 30],
    faces: [at(-144.4, 225), at(0, 225), at(0, 65.8)],
  },
  {
    thickness: 610,
    partition: 270,
    headings: [135, -30],
    faces: [at(-224.4, 305), at(0, 305), at(0, 65.8)],
  },
  {
    thickness: 610,
    partition: 300,
    headings: [135, -15],
    faces: [at(-224.4, 305), at(0, 305), at(0, 59)],
  },
  {
    thickness: 610,
    partition: 90,
    headings: [30, 225],
    faces: [at(0, -65.8), at(0, -305), at(-224.4, -305)],
  },
])(
  'a room at $headings on the end of a $thickness mm wall with a partition at $partition',
  ({ thickness, partition, headings, faces }) => {
    const walls = [
      thickWall({ thickness }),
      wallOf('partition', [at(0, 0), towards(partition)]),
      ...roomAtTheOrigin({ headings, farSideX: 4000 }),
    ]

    it('has a clear outline that goes along the face of the thick wall to its square end', () => {
      const { clearPolygon } = onlyRoom(walls)

      expect(runsThrough(clearPolygon, faces)).toBe(true)
    })

    it('has a clear outline without a spike or a repeated point', () => {
      const { clearPolygon } = onlyRoom(walls)

      expect(spikesAndRepeats(clearPolygon)).toEqual([])
    })
  },
)

describe.each<{ partition: number; headings: [number, number] }>([
  { partition: 345, headings: [135, 30] },
  { partition: 15, headings: [330, 225] },
  { partition: 330, headings: [135, 30] },
])(
  'a room at $headings whose wall leaves the end of a 610 mm wall, partition at $partition',
  ({ partition, headings }) => {
    it('has the floor that the walls leave free', () => {
      const walls = [
        thickWall({ thickness: 610 }),
        wallOf('partition', [at(0, 0), towards(partition)]),
        ...roomAtTheOrigin({ headings, farSideX: 4000 }),
      ]

      const { area } = onlyRoom(walls)

      expect(Math.abs(area - freeFloorArea(walls))).toBeLessThan(AREA_TOLERANCE_MM2)
    })
  },
)

describe('a room beside a slanted wall whose face line crosses that of the square end past it', () => {
  // A face of the 50 mm wall goes through the point where the face of the room wall at -30 starts.
  const throughTheFaceStart = at(28.5, 57 * (Math.sqrt(3) / 2))
  const walls = [
    thickWall({ thickness: 450 }),
    wallOf('partition', [at(0, 0), towards(270)]),
    wallOf(
      'slanted',
      [at(0, 0), towards(headingWithFaceThrough(throughTheFaceStart, 50) + 180)],
      50,
    ),
    ...roomAtTheOrigin({ headings: [135, -30], farSideX: 4000 }),
  ]

  it('has a clear outline that turns off the square end inside the thick wall', () => {
    const { clearPolygon } = onlyRoom(walls)

    expect(runsThrough(clearPolygon, [at(-144.4, 225), at(0, 225), at(0, 65.8)])).toBe(true)
  })

  it('has a clear outline without a spike or a repeated point', () => {
    const { clearPolygon } = onlyRoom(walls)

    expect(spikesAndRepeats(clearPolygon)).toEqual([])
  })
})
