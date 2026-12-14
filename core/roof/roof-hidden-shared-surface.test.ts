import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import {
  hasVertexNear,
  legARoof,
  legBRoof,
  oneStory,
  placedOf,
  surfaceOf,
  totalArea,
} from './joined-roof-samples-test-support'
import { SAMPLE_PLATE_HEIGHT_MM } from './roof-samples-test-support'
import { hiddenRegions, type OwnedSurface } from './roof-hidden-regions'

const AREA_PRECISION_DIGITS = -2
const EARLIER_ORDER = 0
const LATER_ORDER = 1
const SOFFIT_LEVEL_MM = 2300
const SLOPE_OF_WEST_PLANE = 0.5
const ABOVE_WEST_PLANE_BASE_MM = 3200
const FAR_BELOW_WEST_PLANE_BASE_MM = -5000
const NEARLY_SHARED_PITCH = 0.5000001
const NEARLY_SHARED_PLATE_DROP_MM = 0.0002
const PITCH_PART_WAY_OUT_OF_TOLERANCE = 0.5000004
const PITCH_WITHIN_TOLERANCE_OVER_LEG_A = 0.5000002
const PITCH_PART_WAY_BELOW_TOLERANCE = 0.4999996
const JUST_INSIDE_TOLERANCE_MM = 0.0009
const JUST_OUTSIDE_TOLERANCE_MM = 0.0011
const POINT_NEAR_WEST_EAVE_OF_LEG_A: Point = { x: 500, y: 3000 }

const LEG_A_WEST_TRIANGLE: Point[] = [
  { x: 0, y: 0 },
  { x: 3000, y: 3000 },
  { x: 0, y: 6000 },
]
const LEG_B_WEST_QUAD: Point[] = [
  { x: 0, y: 0 },
  { x: 2000, y: 2000 },
  { x: 2000, y: 8000 },
  { x: 0, y: 10000 },
]
const LEG_A_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 10000, y: 6000 },
  { x: 0, y: 6000 },
]
const LEG_B_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 10000 },
  { x: 0, y: 10000 },
]
const SHARED_PART_OF_LEG_A_WEST_TRIANGLE: Point[] = [
  { x: 0, y: 0 },
  { x: 2500, y: 2500 },
  { x: 2500, y: 3500 },
  { x: 0, y: 6000 },
]
const BEYOND_TOLERANCE_PART_OF_LEG_A_WEST_TRIANGLE: Point[] = [
  { x: 2500, y: 2500 },
  { x: 3000, y: 3000 },
  { x: 2500, y: 3500 },
]
const ONE_POINT_IN_EACH_EAVE_BAND_OF_LEG_A: Point[] = [
  { x: 5000, y: -200 },
  { x: -200, y: 3000 },
  { x: 5000, y: 6200 },
  { x: 10200, y: 3000 },
]
const POINTS_OUTSIDE_LEG_B_OUTLINE: Point[] = [
  { x: -200, y: 8000 },
  { x: 4200, y: 8000 },
  { x: 2000, y: 10200 },
  { x: 2000, y: -200 },
]

function levelSurfaceAtSoffit(order: number): OwnedSurface {
  return { plane: { base: SOFFIT_LEVEL_MM, gradient: { x: 0, y: 0 } }, order }
}

function parallelToWestPlane(base: number, order: number): OwnedSurface {
  return { plane: { base, gradient: { x: SLOPE_OF_WEST_PLANE, y: 0 } }, order }
}

/** The leg whose planes sit about 1e-4 mm from those of `legBRoof`, so it shares its surfaces. */
function nearlySharedLegB(): Roof {
  return {
    ...legBRoof(),
    pitch: NEARLY_SHARED_PITCH,
    plateHeight: SAMPLE_PLATE_HEIGHT_MM - NEARLY_SHARED_PLATE_DROP_MM,
  }
}

function legBAtPitch(pitch: number): Roof {
  return { ...legBRoof(), pitch }
}

/** The roof with its outline edges listed from another starting corner, which changes no geometry. */
function startingAtEdge(roof: Roof, firstEdgeIndex: number): Roof {
  const { outline } = roof
  return {
    ...roof,
    outline: [...outline.slice(firstEdgeIndex), ...outline.slice(0, firstEdgeIndex)],
  }
}

function westPlaneOfLegA(order: number): OwnedSurface {
  const project = oneStory([legARoof()])
  return { ...surfaceOf(placedOf(project, legARoof().id), 'west'), order }
}

/** The west plane of the first leg, raised by the given amount, as a surface of the given order. */
function westPlaneOfLegAShiftedBy(shiftMm: number, order: number): OwnedSurface {
  const { plane } = westPlaneOfLegA(order)
  return { plane: { ...plane, base: plane.base + shiftMm }, order }
}

function regionsWithCorners(regions: readonly Point[][], corners: readonly Point[]): Point[][] {
  return regions.filter((region) => corners.every((corner) => hasVertexNear(region, corner)))
}

function expectOneRegionOf(regions: readonly Point[][], corners: readonly Point[], area: number) {
  const matching = regionsWithCorners(regions, corners)
  expect(matching).toHaveLength(1)
  expect(totalArea(matching)).toBeCloseTo(area, AREA_PRECISION_DIGITS)
}

function expectNoRegionHolds(regions: readonly Point[][], points: readonly Point[]): void {
  for (const point of points) {
    expect(regions.some((region) => pointInPolygon(point, region))).toBe(false)
  }
}

describe('hiddenRegions of the two legs of an L-shaped story, whose west planes are one plane', () => {
  it('hides nothing of the west plane of the first leg under the second', () => {
    const project = oneStory([legARoof(), legBRoof()])
    const surface = surfaceOf(placedOf(project, legARoof().id), 'west')

    expect(hiddenRegions(surface, placedOf(project, legBRoof().id))).toEqual([])
  })

  it('hides the triangle of the west plane of the second leg that lies in the plate outline of the first', () => {
    const project = oneStory([legARoof(), legBRoof()])
    const surface = surfaceOf(placedOf(project, legBRoof().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expectOneRegionOf(regions, LEG_A_WEST_TRIANGLE, 9_000_000)
  })

  it('hides nothing of the west plane of the second leg when it comes first', () => {
    const project = oneStory([legBRoof(), legARoof()])
    const surface = surfaceOf(placedOf(project, legBRoof().id), 'west')

    expect(hiddenRegions(surface, placedOf(project, legARoof().id))).toEqual([])
  })

  it('hides the quad of the west plane of the first leg that lies in the plate outline of the second when the second comes first', () => {
    const project = oneStory([legBRoof(), legARoof()])
    const surface = surfaceOf(placedOf(project, legARoof().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, legBRoof().id))

    expectOneRegionOf(regions, LEG_B_WEST_QUAD, 16_000_000)
  })
})

describe('hiddenRegions of a level surface at the soffit height of the other body', () => {
  it('hides the whole footprint of the other body, eave bands included, when that body comes first', () => {
    const project = oneStory([legARoof()])

    const regions = hiddenRegions(
      levelSurfaceAtSoffit(LATER_ORDER),
      placedOf(project, legARoof().id),
    )

    for (const point of ONE_POINT_IN_EACH_EAVE_BAND_OF_LEG_A) {
      expect(regions.some((region) => pointInPolygon(point, region))).toBe(true)
    }
  })

  it('hides only the plate outline of the other body, and no eave band, when that body comes later', () => {
    const project = oneStory([legARoof(), legBRoof()])

    const regions = hiddenRegions(
      levelSurfaceAtSoffit(EARLIER_ORDER),
      placedOf(project, legBRoof().id),
    )

    expect(regions).toHaveLength(1)
    expectOneRegionOf(regions, LEG_B_OUTLINE, 40_000_000)
    expectNoRegionHolds(regions, POINTS_OUTSIDE_LEG_B_OUTLINE)
  })
})

describe('hiddenRegions of a plane parallel to an eave plane of the other body', () => {
  it('hides nothing of a plane parallel to the west plane and above it', () => {
    const project = oneStory([legARoof()])
    const surface = parallelToWestPlane(ABOVE_WEST_PLANE_BASE_MM, LATER_ORDER)

    expect(hiddenRegions(surface, placedOf(project, legARoof().id))).toEqual([])
  })

  it('hides the whole plate outline for a plane parallel to the west plane and far below it', () => {
    const project = oneStory([legARoof()])
    const surface = parallelToWestPlane(FAR_BELOW_WEST_PLANE_BASE_MM, LATER_ORDER)

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expect(regions).toHaveLength(1)
    expectOneRegionOf(regions, LEG_A_OUTLINE, 60_000_000)
  })
})

describe('hiddenRegions of planes that differ by less than the length tolerance', () => {
  it('counts a west plane that is 1e-4 mm off as the same surface, so the later body loses it', () => {
    const project = oneStory([legARoof(), nearlySharedLegB()])
    const surface = surfaceOf(placedOf(project, legARoof().id), 'west')

    expect(hiddenRegions(surface, placedOf(project, nearlySharedLegB().id))).toEqual([])
  })

  it('hides the whole triangle in the plate outline, with no split along a crossing line', () => {
    const project = oneStory([legARoof(), nearlySharedLegB()])
    const surface = surfaceOf(placedOf(project, nearlySharedLegB().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expectOneRegionOf(regions, LEG_A_WEST_TRIANGLE, 9_000_000)
  })

  it('hides the whole quad in the plate outline of the earlier body, with no split along a crossing line', () => {
    const project = oneStory([nearlySharedLegB(), legARoof()])
    const surface = surfaceOf(placedOf(project, legARoof().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, nearlySharedLegB().id))

    expectOneRegionOf(regions, LEG_B_WEST_QUAD, 16_000_000)
  })
})

describe('hiddenRegions of a plane that is within the tolerance over part of the other body', () => {
  it('hides only the part of the west plane within the tolerance when the later body is partly above it', () => {
    const project = oneStory([legARoof(), legBAtPitch(PITCH_PART_WAY_OUT_OF_TOLERANCE)])
    const surface = surfaceOf(placedOf(project, legBRoof().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expectOneRegionOf(regions, SHARED_PART_OF_LEG_A_WEST_TRIANGLE, 8_750_000)
  })

  it('hides nothing of the west plane of the earlier body when the later body is partly above it', () => {
    const project = oneStory([legARoof(), legBAtPitch(PITCH_PART_WAY_OUT_OF_TOLERANCE)])
    const surface = surfaceOf(placedOf(project, legARoof().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, legBRoof().id))

    expect(regions).toEqual([])
  })

  it('hides the whole triangle of the later body when it is shared in part and clearly below in part', () => {
    const project = oneStory([legARoof(), legBAtPitch(PITCH_PART_WAY_BELOW_TOLERANCE)])
    const surface = surfaceOf(placedOf(project, legBRoof().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expectOneRegionOf(regions, LEG_A_WEST_TRIANGLE, 9_000_000)
  })

  it('hides only the part clearly below when the body that is partly shared comes first', () => {
    const project = oneStory([legBAtPitch(PITCH_PART_WAY_BELOW_TOLERANCE), legARoof()])
    const surface = surfaceOf(placedOf(project, legBRoof().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expectOneRegionOf(regions, BEYOND_TOLERANCE_PART_OF_LEG_A_WEST_TRIANGLE, 250_000)
  })

  it.each([0, 1, 2, 3])(
    'hides the same triangle when the outline of the other body starts at edge %i',
    (firstEdgeIndex) => {
      const legA = startingAtEdge(legARoof(), firstEdgeIndex)
      const project = oneStory([legA, legBAtPitch(PITCH_WITHIN_TOLERANCE_OVER_LEG_A)])
      const surface = surfaceOf(placedOf(project, legBRoof().id), 'west')

      const regions = hiddenRegions(surface, placedOf(project, legA.id))

      expectOneRegionOf(regions, LEG_A_WEST_TRIANGLE, 9_000_000)
    },
  )
})

describe('hiddenRegions of a plane just inside and just outside the length tolerance band', () => {
  it('counts a plane just inside the tolerance below the west plane as shared, so the earlier body keeps it', () => {
    const project = oneStory([legARoof()])
    const surface = westPlaneOfLegAShiftedBy(-JUST_INSIDE_TOLERANCE_MM, EARLIER_ORDER)

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expectNoRegionHolds(regions, [POINT_NEAR_WEST_EAVE_OF_LEG_A])
  })

  it('counts a plane just outside the tolerance below the west plane as hidden, whatever the order', () => {
    const project = oneStory([legARoof()])
    const surface = westPlaneOfLegAShiftedBy(-JUST_OUTSIDE_TOLERANCE_MM, EARLIER_ORDER)

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expect(regions.some((region) => pointInPolygon(POINT_NEAR_WEST_EAVE_OF_LEG_A, region))).toBe(
      true,
    )
  })

  it('counts a plane just inside the tolerance above the west plane as shared, so the later body loses it', () => {
    const project = oneStory([legARoof()])
    const surface = westPlaneOfLegAShiftedBy(JUST_INSIDE_TOLERANCE_MM, LATER_ORDER)

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expect(regions.some((region) => pointInPolygon(POINT_NEAR_WEST_EAVE_OF_LEG_A, region))).toBe(
      true,
    )
  })

  it('counts a plane just outside the tolerance above the west plane as visible, whatever the order', () => {
    const project = oneStory([legARoof()])
    const surface = westPlaneOfLegAShiftedBy(JUST_OUTSIDE_TOLERANCE_MM, LATER_ORDER)

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expectNoRegionHolds(regions, [POINT_NEAR_WEST_EAVE_OF_LEG_A])
  })
})
