import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import {
  crossGableRoof,
  legARoof,
  mainRoof,
  hasVertexNear,
  oneStory,
  placedOf,
  sampleFloor,
  surfaceOf,
  totalArea,
  twoStory,
  UPPER_FLOOR_ELEVATION_MM,
  VERTEX_TOLERANCE_MM,
  wingRoof,
} from './joined-roof-samples-test-support'
import { hiddenRegions, type OwnedSurface } from './roof-hidden-regions'
import { SAMPLE_PLATE_HEIGHT_MM } from './roof-samples-test-support'

const FAR_AWAY_MM = 20_000
const WING_OVERLAP_SHIFT_MM = -6000
/** Inside the main outline and over the wing's west eave, where the wing surface is below 3000. */
const LOW_WING_POINT: Point = { x: 3500, y: 3000 }
const MAIN_SOUTH_BASE_ON_UPPER_FLOOR_MM = 5700
const HIP_PITCH = 0.5
const POINT_UNDER_THE_WEST_PLANE_OF_LEG_A: Point = { x: 2000, y: 3000 }
const LATER_THAN_THE_BODY_ORDER = 1

function withoutOverhang(roof: Roof): Roof {
  return { ...roof, overhang: 0, rakeOverhang: 0 }
}

function shifted(roof: Roof, dx: number, dy: number): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x + dx, y: edge.start.y + dy },
    })),
  }
}

describe('eaveHeightPlane', () => {
  it('lifts the plane over an eave edge by the elevation of the floor that holds the body', () => {
    const main = placedOf(twoStory(), mainRoof().id)

    const { plane } = surfaceOf(main, 'south')

    expect(plane.base).toBeCloseTo(MAIN_SOUTH_BASE_ON_UPPER_FLOOR_MM)
    expect(plane.gradient.x).toBeCloseTo(0)
    expect(plane.gradient.y).toBeCloseTo(HIP_PITCH)
  })
})

describe('hiddenRegions', () => {
  it('finds the part of the main south plane that lies under a cross gable', () => {
    const project = oneStory([mainRoof(), withoutOverhang(crossGableRoof())])
    const surface = surfaceOf(placedOf(project, mainRoof().id), 'south')

    const regions = hiddenRegions(surface, placedOf(project, crossGableRoof().id))

    expect(regions).toHaveLength(1)
    expect(totalArea(regions)).toBeCloseTo(8_000_000)
    const pentagon = [
      { x: 3000, y: -1000 },
      { x: 7000, y: -1000 },
      { x: 7000, y: 0 },
      { x: 5000, y: 2000 },
      { x: 3000, y: 0 },
    ]
    for (const corner of pentagon) expect(hasVertexNear(regions[0] ?? [], corner)).toBe(true)
  })

  it('finds the part of the gable west plane that lies under the main body', () => {
    const project = oneStory([withoutOverhang(mainRoof()), crossGableRoof()])
    const surface = surfaceOf(placedOf(project, crossGableRoof().id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, mainRoof().id))

    expect(regions).toHaveLength(1)
    expect(totalArea(regions)).toBeCloseTo(27_000_000)
    for (const { x, y } of regions[0] ?? []) {
      expect(y).toBeGreaterThanOrEqual(-VERTEX_TOLERANCE_MM)
      expect(y).toBeGreaterThanOrEqual(x - 3000 - VERTEX_TOLERANCE_MM)
      expect(y).toBeLessThanOrEqual(9000 - x + VERTEX_TOLERANCE_MM)
    }
  })

  it('hides nothing of an upper plane under a lower body', () => {
    const project = twoStory()
    const surface = surfaceOf(placedOf(project, mainRoof().id), 'south')

    const regions = hiddenRegions(surface, placedOf(project, wingRoof().id))

    expect(regions).toEqual([])
  })

  it('hides the overlap of a lower plane under an upper body, whose solid reaches the ground', () => {
    const movedWing = shifted(wingRoof(), 0, WING_OVERLAP_SHIFT_MM)
    const project = {
      floors: [
        sampleFloor('ground', 0, { roofs: [movedWing] }),
        sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [mainRoof()] }),
      ],
    }
    const surface = surfaceOf(placedOf(project, movedWing.id), 'west')

    const regions = hiddenRegions(surface, placedOf(project, mainRoof().id))

    expect(regions.some((region) => pointInPolygon(LOW_WING_POINT, region))).toBe(true)
  })

  it('reads the surface as a whole plane, so a gable far along the eave hides the same pentagon', () => {
    const farGable = shifted(withoutOverhang(crossGableRoof()), FAR_AWAY_MM, 0)
    const project = oneStory([mainRoof(), farGable])
    const surface = surfaceOf(placedOf(project, mainRoof().id), 'south')

    const regions = hiddenRegions(surface, placedOf(project, farGable.id))

    expect(regions).toHaveLength(1)
    expect(totalArea(regions)).toBeCloseTo(8_000_000)
    const pentagon = [
      { x: 23000, y: -1000 },
      { x: 27000, y: -1000 },
      { x: 27000, y: 0 },
      { x: 25000, y: 2000 },
      { x: 23000, y: 0 },
    ]
    for (const corner of pentagon) expect(hasVertexNear(regions[0] ?? [], corner)).toBe(true)
  })
})

describe('hiddenRegions of a plane parallel to an eave plane and exactly the length tolerance above it', () => {
  it('counts the plane as the same surface, so the later body loses what is under the earlier one', () => {
    const project = {
      floors: [sampleFloor('sunken', -SAMPLE_PLATE_HEIGHT_MM, { roofs: [legARoof()] })],
    }
    const surface: OwnedSurface = {
      plane: { base: LENGTH_TOLERANCE_MM, gradient: { x: HIP_PITCH, y: 0 } },
      order: LATER_THAN_THE_BODY_ORDER,
    }

    const regions = hiddenRegions(surface, placedOf(project, legARoof().id))

    expect(
      regions.some((region) => pointInPolygon(POINT_UNDER_THE_WEST_PLANE_OF_LEG_A, region)),
    ).toBe(true)
  })
})
