import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import {
  coverStoryRoofs,
  MINIMUM_COVER_STORY_SIDE_MM,
  type RoofStartingValues,
} from './cover-story'
import { SAMPLE_OVERHANG_MM, SAMPLE_PITCH } from './roof-samples-test-support'

const VALUES: RoofStartingValues = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }

const LENGTH_ROOM_NORTH = 6000
const WING_ROOM_EAST = 4000
const WING_ROOM_NORTH = 10000

function rectangle(southWest: Point, northEast: Point): Point[] {
  return [
    southWest,
    { x: northEast.x, y: southWest.y },
    northEast,
    { x: southWest.x, y: northEast.y },
  ]
}

const LENGTH_ROOM = rectangle({ x: 0, y: 0 }, { x: 10000, y: LENGTH_ROOM_NORTH })
const WING_ROOM = rectangle(
  { x: 0, y: LENGTH_ROOM_NORTH },
  { x: WING_ROOM_EAST, y: WING_ROOM_NORTH },
)

describe('coverStoryRoofs outline rules', () => {
  it('gives no roof when a separate room stands apart from the L', () => {
    const apart = rectangle({ x: 12000, y: 0 }, { x: 16000, y: 4000 })

    expect(coverStoryRoofs([LENGTH_ROOM, WING_ROOM, apart], VALUES)).toEqual([])
  })

  it('gives no roof for two rooms that touch only at a corner', () => {
    const southWest = rectangle({ x: 0, y: 0 }, { x: 4000, y: 4000 })
    const northEast = rectangle({ x: 4000, y: 4000 }, { x: 8000, y: 8000 })

    expect(coverStoryRoofs([southWest, northEast], VALUES)).toEqual([])
  })

  it('covers a wing exactly the minimum side wide and not one millimeter less', () => {
    const wingAt = (west: number, width: number) =>
      rectangle({ x: west, y: LENGTH_ROOM_NORTH }, { x: west + width, y: WING_ROOM_NORTH })
    const wide = coverStoryRoofs(
      [LENGTH_ROOM, wingAt(MINIMUM_COVER_STORY_SIDE_MM, WING_ROOM_EAST)],
      VALUES,
    )
    const narrow = coverStoryRoofs(
      [LENGTH_ROOM, wingAt(MINIMUM_COVER_STORY_SIDE_MM - 1, WING_ROOM_EAST)],
      VALUES,
    )

    expect(wide).toHaveLength(2)
    expect((wide[1] as Roof).outline.map((edge) => edge.start)).toEqual(
      rectangle(
        { x: MINIMUM_COVER_STORY_SIDE_MM, y: 0 },
        { x: MINIMUM_COVER_STORY_SIDE_MM + WING_ROOM_EAST, y: WING_ROOM_NORTH },
      ),
    )
    expect(narrow).toEqual([])
  })

  it('gives no roof for a lobe narrower than the minimum side', () => {
    const lobe = rectangle(
      { x: 4000, y: LENGTH_ROOM_NORTH },
      { x: 4000 + MINIMUM_COVER_STORY_SIDE_MM - 1, y: 9000 },
    )

    expect(coverStoryRoofs([LENGTH_ROOM, lobe], VALUES)).toEqual([])
  })

  it('gives no roof for a slot narrower than the minimum side', () => {
    const north = rectangle({ x: 0, y: 0 }, { x: 10000, y: 4000 })
    const west = rectangle({ x: 0, y: 4000 }, { x: 4000, y: 6000 })
    const east = rectangle(
      { x: 4000 + MINIMUM_COVER_STORY_SIDE_MM - 1, y: 4000 },
      { x: 10000, y: 6000 },
    )

    expect(coverStoryRoofs([north, west, east], VALUES)).toEqual([])
  })
})
