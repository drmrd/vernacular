import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { expandBays } from './bay-expansion'
import { facetLengths } from './bay-facets'
import { HOUSE_WALL_THICKNESS_MM, houseFloor } from './bay-house-test-support'
import { FACE_PAST_MITER_MM, cornerSetbacks, miterFloors } from './bay-miter-test-support'
import { sampleBowBay } from './bay-test-support'
import type { Bay } from '../model/bay'
import type { Floor } from '../model/types'

const FACETS = 3
/** Deeper than 0.26 of its width, where a post of 25 mm no longer clears the miter on a 150 mm wall. */
const DEEP_BOW = { width: 2400, depth: 720 }
const SOLID_POST_MM = 50
const THIN_FACET_WALL_MM = 100
const THICK_FACET_WALL_MM = 200
const THIN_HOST_WALL_MM = 100
/** Solid stone with plaster: 316 mm in all, where the thickness stored on the wall says 150. */
const STONE_PROFILE = 'solid-masonry-stone'
const STONE_PROFILE_THICKNESS_MM = 316

/** The windows at the two host wall ends of the bow keep their floor from the miter of both walls. */
function expectHostEndsPastTheMiter(bow: Bay, floor: Floor, hostThickness: number): void {
  const [floorAtWall] = miterFloors(bow, bow.wallThickness!, hostThickness)
  const lengths = facetLengths(bow)
  const windows = expandBays(floor).windows
  const first = windows[0]!
  const last = windows[windows.length - 1]!

  expect(first.position - first.width / 2).toBeGreaterThanOrEqual(
    floorAtWall! - LENGTH_TOLERANCE_MM,
  )
  expect(lengths.at(-1)! - last.position - last.width / 2).toBeGreaterThanOrEqual(
    floorAtWall! - LENGTH_TOLERANCE_MM,
  )
}

describe('the jamb of a bow window at a mitered corner', () => {
  it('keeps the void of each window of a deep three-facet bow 12.5 mm past the miter', () => {
    const bow = sampleBowBay({ side: 'negative', segments: FACETS, ...DEEP_BOW })
    const setbacks = cornerSetbacks(bow, HOUSE_WALL_THICKNESS_MM)
    const lengths = facetLengths(bow)
    const windows = expandBays(houseFloor([bow])).windows

    expect(windows).toHaveLength(FACETS)
    windows.forEach((window, index) => {
      const start = window.position - window.width / 2
      const end = lengths[index]! - window.position - window.width / 2
      const leastStart = setbacks[index]! + FACE_PAST_MITER_MM - LENGTH_TOLERANCE_MM
      const leastEnd = setbacks[index + 1]! + FACE_PAST_MITER_MM - LENGTH_TOLERANCE_MM

      expect(start, `facet ${index} at its start`).toBeGreaterThanOrEqual(leastStart)
      expect(end, `facet ${index} at its end`).toBeGreaterThanOrEqual(leastEnd)
    })
  })

  it('keeps the first and last window past the miter of the host wall when the bow walls are thinner', () => {
    const bow = sampleBowBay({ side: 'negative', wallThickness: THIN_FACET_WALL_MM })

    expectHostEndsPastTheMiter(bow, houseFloor([bow]), HOUSE_WALL_THICKNESS_MM)
  })

  it('keeps the first and last window past the miter of the host wall when the bow walls are thicker', () => {
    const bow = sampleBowBay({ side: 'negative', wallThickness: THICK_FACET_WALL_MM })
    const floor = houseFloor([bow])
    const host = { ...floor.walls[0]!, thickness: THIN_HOST_WALL_MM }
    const thinHouse = { ...floor, walls: [host, ...floor.walls.slice(1)] }

    expectHostEndsPastTheMiter(bow, thinHouse, THIN_HOST_WALL_MM)
  })

  it('keeps the first and last window past the miter of a host wall as thick as its construction profile', () => {
    const bow = sampleBowBay({ side: 'negative' })
    const floor = houseFloor([bow])
    const host = { ...floor.walls[0]!, constructionProfile: STONE_PROFILE }
    const profiledHouse = { ...floor, walls: [host, ...floor.walls.slice(1)] }
    const [floorAtWall] = miterFloors(bow, STONE_PROFILE_THICKNESS_MM)
    const windows = expandBays(profiledHouse).windows
    const first = windows[0]!

    expect(host.thickness).toBe(HOUSE_WALL_THICKNESS_MM)
    expect(floorAtWall).toBeGreaterThan(SOLID_POST_MM)
    expect(first.position - first.width / 2).toBeGreaterThanOrEqual(
      floorAtWall! - LENGTH_TOLERANCE_MM,
    )
  })
})
