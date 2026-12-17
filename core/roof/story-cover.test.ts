import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM, SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import {
  coverStoryRoofs,
  MINIMUM_COVER_STORY_SIDE_MM,
  type RoofStartingValues,
  storyCover,
} from './cover-story'
import { SAMPLE_OVERHANG_MM, SAMPLE_PITCH } from './roof-samples-test-support'

const VALUES: RoofStartingValues = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }
const STORY_COVER_SEED = 2026121701
const STORY_COVER_RUNS = 200
const GRID_MM = 100
const MAXIMUM_GRID_STEPS = 30
const BEYOND_EXTENT_STEPS = 3000
const LENGTH_EAST = 8000
const LENGTH_NORTH = 6000
const WING_NORTH = 10000

function rectangle(southWest: Point, northEast: Point): Point[] {
  return [
    southWest,
    { x: northEast.x, y: southWest.y },
    northEast,
    { x: southWest.x, y: northEast.y },
  ]
}

const LENGTH_ROOM = rectangle({ x: 0, y: 0 }, { x: LENGTH_EAST, y: LENGTH_NORTH })
const WING_ROOM = rectangle({ x: 0, y: LENGTH_NORTH }, { x: 4000, y: WING_NORTH })

/** What a roof is, apart from its ids. */
function shapeOf(roof: Roof) {
  return {
    corners: roof.outline.map((edge) => edge.start),
    kinds: roof.outline.map((edge) => edge.kind),
    pitch: roof.pitch,
    overhang: roof.overhang,
    rakeOverhang: roof.rakeOverhang,
  }
}

function roofsOf(outerPolygons: readonly (readonly Point[])[]): Roof[] {
  const cover = storyCover(outerPolygons, VALUES)
  expect(cover).toHaveProperty('roofs')
  return 'roofs' in cover ? cover.roofs : []
}

function wingOfWidth(width: number): Point[] {
  return rectangle({ x: 0, y: LENGTH_NORTH }, { x: width, y: WING_NORTH })
}

describe('storyCover', () => {
  it('covers one room with the body that coverStoryRoofs gives for the same input', () => {
    const roofs = roofsOf([LENGTH_ROOM])

    expect(roofs.map(shapeOf)).toEqual(coverStoryRoofs([LENGTH_ROOM], VALUES).map(shapeOf))
    expect(roofs).toHaveLength(1)
    expect(shapeOf(roofs[0] as Roof)).toMatchObject({
      corners: LENGTH_ROOM,
      pitch: SAMPLE_PITCH,
      overhang: SAMPLE_OVERHANG_MM,
    })
  })

  it('covers an L of two rooms with two bodies, the larger first', () => {
    const roofs = roofsOf([WING_ROOM, LENGTH_ROOM])

    expect(roofs.map((roof) => shapeOf(roof).corners)).toEqual([
      LENGTH_ROOM,
      rectangle({ x: 0, y: 0 }, { x: 4000, y: WING_NORTH }),
    ])
  })

  it('refuses a story with no rooms as having no rooms', () => {
    expect(storyCover([], VALUES)).toEqual({ refusal: 'no-rooms' })
  })

  it('refuses a rectangle with a canted bay as having a slanted side', () => {
    const bay: Point[] = [
      { x: 3000, y: 0 },
      { x: 4000, y: -1000 },
      { x: 6000, y: -1000 },
      { x: 7000, y: 0 },
    ]

    expect(storyCover([LENGTH_ROOM, bay], VALUES)).toEqual({ refusal: 'slanted-side' })
  })

  it('refuses two rooms 2000 mm apart as separate outlines', () => {
    const apart = rectangle({ x: LENGTH_EAST + 2000, y: 0 }, { x: LENGTH_EAST + 6000, y: 4000 })

    expect(storyCover([LENGTH_ROOM, apart], VALUES)).toEqual({ refusal: 'separate-outlines' })
  })

  it('refuses two rooms that touch only at a corner as separate outlines', () => {
    const southWest = rectangle({ x: 0, y: 0 }, { x: 4000, y: 4000 })
    const northEast = rectangle({ x: 4000, y: 4000 }, { x: 8000, y: 8000 })

    expect(storyCover([southWest, northEast], VALUES)).toEqual({ refusal: 'separate-outlines' })
  })

  it('refuses a wing one millimeter narrower than the minimum side and covers one of that width', () => {
    expect(storyCover([LENGTH_ROOM, wingOfWidth(MINIMUM_COVER_STORY_SIDE_MM - 1)], VALUES)).toEqual(
      { refusal: 'short-side' },
    )
    expect(roofsOf([LENGTH_ROOM, wingOfWidth(MINIMUM_COVER_STORY_SIDE_MM)])).toHaveLength(2)
  })

  it('covers a wing exactly one length tolerance under the minimum side and refuses one just below', () => {
    const shortestAccepted = MINIMUM_COVER_STORY_SIDE_MM - LENGTH_TOLERANCE_MM

    expect(roofsOf([LENGTH_ROOM, wingOfWidth(shortestAccepted)])).toHaveLength(2)
    expect(
      storyCover([LENGTH_ROOM, wingOfWidth(shortestAccepted - LENGTH_TOLERANCE_MM)], VALUES),
    ).toEqual({
      refusal: 'short-side',
    })
  })

  it('refuses a convex story beyond the supported extent as breaking the roof rules', () => {
    const beyondExtent = rectangle({ x: 0, y: 0 }, { x: SUPPORTED_EXTENT_MM + 1000, y: 6000 })

    expect(storyCover([beyondExtent], VALUES)).toEqual({ refusal: 'roof-rule' })
  })

  it('refuses a right-angle story beyond the supported extent as breaking the roof rules', () => {
    const farWing = rectangle({ x: 0, y: LENGTH_NORTH }, { x: 4000, y: SUPPORTED_EXTENT_MM + 1000 })

    expect(storyCover([LENGTH_ROOM, farWing], VALUES)).toEqual({ refusal: 'roof-rule' })
  })

  it('refuses exactly the stories for which coverStoryRoofs gives no roof, and otherwise agrees with it', () => {
    const steps = fc.integer({ min: 1, max: MAXIMUM_GRID_STEPS })
    const sizes = fc.oneof(steps, fc.constant(BEYOND_EXTENT_STEPS))
    const bay: Point[] = [
      { x: 3000, y: 0 },
      { x: 4000, y: -1000 },
      { x: 6000, y: -1000 },
      { x: 7000, y: 0 },
    ]
    const stories = fc
      .tuple(sizes, sizes, steps, steps, fc.constantFrom('rectangle', 'l', 'bay', 'apart'))
      .map(([width, depth, wingWidth, wingDepth, form]) => {
        const main = rectangle({ x: 0, y: 0 }, { x: width * GRID_MM * 4, y: depth * GRID_MM * 4 })
        const north = depth * GRID_MM * 4
        const wing = rectangle(
          { x: 0, y: north },
          { x: wingWidth * GRID_MM, y: north + wingDepth * GRID_MM * 4 },
        )
        const apart = rectangle(
          { x: width * GRID_MM * 4 + GRID_MM, y: 0 },
          { x: width * GRID_MM * 4 + GRID_MM * (1 + wingWidth), y: GRID_MM * wingDepth },
        )
        const byForm = {
          rectangle: [main],
          l: [main, wing],
          bay: [main, bay],
          apart: [main, apart],
        }
        return byForm[form]
      })

    fc.assert(
      fc.property(stories, (story) => {
        const roofs = coverStoryRoofs(story, VALUES)
        const cover = storyCover(story, VALUES)
        if (roofs.length === 0) {
          expect(cover).toHaveProperty('refusal')
        } else {
          expect(cover).toHaveProperty('roofs')
          expect('roofs' in cover ? cover.roofs.map(shapeOf) : []).toEqual(roofs.map(shapeOf))
        }
      }),
      { numRuns: STORY_COVER_RUNS, seed: STORY_COVER_SEED },
    )
  })
})
