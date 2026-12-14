import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import type { Point } from '../model/types'
import {
  crossGableRoof,
  hasVertexNear,
  mainRoof,
  oneStory,
  placedOf,
  surfaceOf,
  totalArea,
  twoStory,
  VERTEX_TOLERANCE_MM,
  wingRoof,
} from './joined-roof-samples-test-support'
import { hiddenRegions, type OwnedSurface } from './roof-hidden-regions'

const AREA_PRECISION_DIGITS = -1
const LEVEL_SURFACE_HEIGHT_MM = 2400
const LATER_ORDER = 1
const WING_SOUTH_Y_MM = 6000
const WING_NORTH_RAKE_POINT: Point = { x: 5000, y: 10150 }
const UNDER_MAIN_NORTH_EAVE_POINT: Point = { x: 6000, y: 6200 }

interface ExpectedRegion {
  corners: Point[]
  area: number
}

function expectRegions(regions: readonly Point[][], expected: readonly ExpectedRegion[]): void {
  expect(regions).toHaveLength(expected.length)
  for (const { corners, area } of expected) {
    const matching = regions.filter((region) => corners.every((c) => hasVertexNear(region, c)))
    expect(matching).toHaveLength(1)
    expect(totalArea(matching)).toBeCloseTo(area, AREA_PRECISION_DIGITS)
  }
  const total = expected.reduce((sum, { area }) => sum + area, 0)
  expect(totalArea(regions)).toBeCloseTo(total, AREA_PRECISION_DIGITS)
}

function levelSurface(): OwnedSurface {
  return {
    plane: { base: LEVEL_SURFACE_HEIGHT_MM, gradient: { x: 0, y: 0 } },
    order: LATER_ORDER,
  }
}

describe('hiddenRegions in the eave bands of the other body', () => {
  it('adds one quad in each eave band of a cross gable to the hidden part of the main south plane', () => {
    const project = oneStory([mainRoof(), crossGableRoof()])
    const surface = surfaceOf(placedOf(project, mainRoof().id), 'south')

    const regions = hiddenRegions(surface, placedOf(project, crossGableRoof().id))

    expectRegions(regions, [
      {
        corners: [
          { x: 3000, y: -1000 },
          { x: 7000, y: -1000 },
          { x: 7000, y: 0 },
          { x: 5000, y: 2000 },
          { x: 3000, y: 0 },
        ],
        area: 8_000_000,
      },
      {
        corners: [
          { x: 2600, y: -800 },
          { x: 3000, y: -800 },
          { x: 3000, y: 0 },
          { x: 2600, y: -400 },
        ],
        area: 240_000,
      },
      {
        corners: [
          { x: 7000, y: -800 },
          { x: 7400, y: -800 },
          { x: 7400, y: -400 },
          { x: 7000, y: 0 },
        ],
        area: 240_000,
      },
    ])
  })

  it('adds one quad in each of the south and north eave bands of main to the hidden gable west plane', () => {
    const project = oneStory([mainRoof(), crossGableRoof()])
    const surface = surfaceOf(placedOf(project, crossGableRoof().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, mainRoof().id))

    expectRegions(regions, [
      {
        corners: [
          { x: 0, y: 0 },
          { x: 3000, y: 0 },
          { x: 6000, y: 3000 },
          { x: 3000, y: 6000 },
          { x: 0, y: 6000 },
        ],
        area: 27_000_000,
      },
      {
        corners: [
          { x: 2200, y: -400 },
          { x: 2600, y: -400 },
          { x: 3000, y: 0 },
          { x: 2200, y: 0 },
        ],
        area: 240_000,
      },
      {
        corners: [
          { x: 2200, y: 6000 },
          { x: 3000, y: 6000 },
          { x: 2600, y: 6400 },
          { x: 2200, y: 6400 },
        ],
        area: 240_000,
      },
    ])
  })

  it('measures the eave soffit of the other body in world heights, not in its own floor heights', () => {
    const project = twoStory()
    const surface = surfaceOf(placedOf(project, wingRoof().id), 'east')

    const regions = hiddenRegions(surface, placedOf(project, mainRoof().id))

    expectRegions(regions, [
      {
        corners: [
          { x: 1000, y: 0 },
          { x: 10000, y: 0 },
          { x: 10000, y: 6000 },
          { x: 1000, y: 6000 },
          { x: 500, y: 5500 },
          { x: 500, y: 500 },
        ],
        area: 56_750_000,
      },
      {
        corners: [
          { x: 1400, y: -400 },
          { x: 1800, y: -400 },
          { x: 1800, y: 0 },
          { x: 1000, y: 0 },
        ],
        area: 240_000,
      },
      {
        corners: [
          { x: 1000, y: 6000 },
          { x: 1800, y: 6000 },
          { x: 1800, y: 6400 },
          { x: 1400, y: 6400 },
        ],
        area: 240_000,
      },
    ])
    expect(regions.some((region) => pointInPolygon(UNDER_MAIN_NORTH_EAVE_POINT, region))).toBe(
      false,
    )
  })
})

describe('hiddenRegions at the edges of the other body that are not eaves', () => {
  it('makes no eave band for the gable edge of the other body, even under its rake overhang', () => {
    const project = twoStory()

    const regions = hiddenRegions(levelSurface(), placedOf(project, wingRoof().id))

    expectRegions(regions, [
      {
        corners: [
          { x: 3000, y: 6000 },
          { x: 7000, y: 6000 },
          { x: 7000, y: 10000 },
          { x: 3000, y: 10000 },
        ],
        area: 16_000_000,
      },
      {
        corners: [
          { x: 2600, y: 6000 },
          { x: 3000, y: 6000 },
          { x: 3000, y: 10300 },
          { x: 2600, y: 10300 },
        ],
        area: 1_720_000,
      },
      {
        corners: [
          { x: 7000, y: 6000 },
          { x: 7400, y: 6000 },
          { x: 7400, y: 10300 },
          { x: 7000, y: 10300 },
        ],
        area: 1_720_000,
      },
    ])
    expect(regions.some((region) => pointInPolygon(WING_NORTH_RAKE_POINT, region))).toBe(false)
  })

  it('makes no eave band, not even an empty one, for the abutting edge of the other body', () => {
    const project = twoStory()

    const regions = hiddenRegions(levelSurface(), placedOf(project, wingRoof().id))

    expect(regions).toHaveLength(3)
    for (const region of regions) {
      for (const { y } of region)
        expect(y).toBeGreaterThanOrEqual(WING_SOUTH_Y_MM - VERTEX_TOLERANCE_MM)
    }
  })

  it('makes no band for an eave edge with no overhang, so no sliver of no width is hidden', () => {
    const noOverhangGable = { ...crossGableRoof(), overhang: 0 }
    const project = oneStory([mainRoof(), noOverhangGable])
    const surface = surfaceOf(placedOf(project, mainRoof().id), 'south')

    const regions = hiddenRegions(surface, placedOf(project, noOverhangGable.id))

    expectRegions(regions, [
      {
        corners: [
          { x: 3000, y: -1000 },
          { x: 7000, y: -1000 },
          { x: 7000, y: 0 },
          { x: 5000, y: 2000 },
          { x: 3000, y: 0 },
        ],
        area: 8_000_000,
      },
    ])
  })
})
