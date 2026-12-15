import { describe, expect, it } from 'vitest'
import { pointInPolygon, polygonArea } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import {
  legARoof,
  legBRoof,
  oneStory,
  placedOf,
  surfaceOf,
  totalArea,
} from './joined-roof-samples-test-support'
import { hiddenRegions, type OwnedSurface } from './roof-hidden-regions'
import { SAMPLE_PITCH, SAMPLE_PLATE_HEIGHT_MM } from './roof-samples-test-support'

/** Planes share the tolerance band only when their gradients differ by less than 0.01. */
const SLOPE_TOLERANCE = 0.01
const SLOPE_JUST_UNDER_TOLERANCE = 0.009
const SLOPE_JUST_OVER_TOLERANCE = 0.011
const CROSSING_LINE_X_MM = 1000
const SHALLOWER_PITCH = 0.4
const SHALLOWER_PITCH_PLATE_RAISE_MM = 100
const AREA_BEYOND_CROSSING_LINE_MM2 = 5_000_000
const EXACT_AREA_PRECISION_DIGITS = 0
const BAND_EDGE_PRECISION_DIGITS = 2
const EARLIER_THAN_EVERY_BODY = -1
const SLOPE_OF_SURFACE_ACROSS_LEG_A = 0.1
const LEG_A_LONGEST_SIDE_MM = 10_000
const LEG_A_HIDDEN_AREA_UNDER_SURFACE_MM2 = 45_000_000
const POINT_BETWEEN_CROSSING_AND_APEX: Point = { x: 2000, y: 3000 }
const POINT_UNDER_THE_MIDDLE_OF_LEG_A: Point = { x: 5000, y: 3000 }
const LEVEL_SURFACE_ABOVE_THE_PLATE_MM = 10

/** The tolerance band of the crossing line, in x, for two planes whose slopes differ by `slope`. */
function bandWidthAcrossCrossingMm(slope: number): number {
  return LENGTH_TOLERANCE_MM / slope
}

/** The second leg at a pitch whose plate is raised so its west plane crosses that of the first at x = 1000. */
function legBCrossingFirstLegWestPlaneAtX1000(pitch: number): Roof {
  const raiseMm = (SAMPLE_PITCH - pitch) * CROSSING_LINE_X_MM
  return legBAtPitch(pitch, raiseMm)
}

function legBAtPitch(pitch: number, plateRaiseMm: number): Roof {
  return { ...legBRoof(), pitch, plateHeight: SAMPLE_PLATE_HEIGHT_MM + plateRaiseMm }
}

/** The roof with its outline edges listed from another starting corner, which changes no geometry. */
function startingAtEdge(roof: Roof, firstEdgeIndex: number): Roof {
  const { outline } = roof
  return {
    ...roof,
    outline: [...outline.slice(firstEdgeIndex), ...outline.slice(0, firstEdgeIndex)],
  }
}

/** The part of the later leg's west plane hidden under the first leg, as one convex region. */
function regionHiddenUnderLegA(later: Roof): Point[] {
  const project = oneStory([legARoof(), later])
  const surface = surfaceOf(placedOf(project, later.id), 'west')
  const regions = hiddenRegions(surface, placedOf(project, legARoof().id))
  const found = regions.find((region) => pointInPolygon(POINT_BETWEEN_CROSSING_AND_APEX, region))
  if (found === undefined) throw new Error('no region holds the point')
  return found
}

function leftmostX(region: readonly Point[]): number {
  return Math.min(...region.map((vertex) => vertex.x))
}

function levelPlateSurfaceSlopingAcrossLegA(): OwnedSurface {
  return {
    plane: {
      base: SAMPLE_PLATE_HEIGHT_MM,
      gradient: { x: 0, y: SLOPE_OF_SURFACE_ACROSS_LEG_A },
    },
    order: EARLIER_THAN_EVERY_BODY,
  }
}

describe('hiddenRegions of two planes that cross at a clear angle', () => {
  it('cuts the west plane of a shallower later body exactly on the crossing line', () => {
    const region = regionHiddenUnderLegA(
      legBAtPitch(SHALLOWER_PITCH, SHALLOWER_PITCH_PLATE_RAISE_MM),
    )

    expect(Math.abs(leftmostX(region) - CROSSING_LINE_X_MM)).toBeLessThanOrEqual(
      LENGTH_TOLERANCE_MM,
    )
    expect(polygonArea(region)).toBeCloseTo(
      AREA_BEYOND_CROSSING_LINE_MM2,
      EXACT_AREA_PRECISION_DIGITS,
    )
  })

  it.each([0, 1, 2, 3])(
    'hides the same area, to within the length tolerance along the longest side, when the outline starts at edge %i',
    (firstEdgeIndex) => {
      const legA = startingAtEdge(legARoof(), firstEdgeIndex)
      const project = oneStory([legA])

      const regions = hiddenRegions(
        levelPlateSurfaceSlopingAcrossLegA(),
        placedOf(project, legA.id),
      )

      expect(regions).toHaveLength(1)
      expect(
        Math.abs(totalArea(regions) - LEG_A_HIDDEN_AREA_UNDER_SURFACE_MM2),
      ).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM * LEG_A_LONGEST_SIDE_MM)
    },
  )
})

describe(`hiddenRegions of two planes whose slopes differ by about ${SLOPE_TOLERANCE}`, () => {
  it('shares the tolerance band when the slopes differ by just under it, so the later body loses the band', () => {
    const pitch = SAMPLE_PITCH - SLOPE_JUST_UNDER_TOLERANCE

    const region = regionHiddenUnderLegA(legBCrossingFirstLegWestPlaneAtX1000(pitch))

    expect(leftmostX(region)).toBeCloseTo(
      CROSSING_LINE_X_MM - bandWidthAcrossCrossingMm(SLOPE_JUST_UNDER_TOLERANCE),
      BAND_EDGE_PRECISION_DIGITS,
    )
  })

  it('cuts exactly on the crossing line when the slopes differ by just over it', () => {
    const pitch = SAMPLE_PITCH - SLOPE_JUST_OVER_TOLERANCE

    const region = regionHiddenUnderLegA(legBCrossingFirstLegWestPlaneAtX1000(pitch))

    expect(Math.abs(leftmostX(region) - CROSSING_LINE_X_MM)).toBeLessThanOrEqual(
      LENGTH_TOLERANCE_MM,
    )
  })
})

describe('hiddenRegions of a level surface under a plane whose slope is exactly the tolerance', () => {
  it('cuts exactly on the crossing line, as slopes of the tolerance or more do not share a band', () => {
    const gentleLegA = { ...legARoof(), pitch: SLOPE_TOLERANCE }
    const project = oneStory([gentleLegA])
    const surface: OwnedSurface = {
      plane: {
        base: SAMPLE_PLATE_HEIGHT_MM + LEVEL_SURFACE_ABOVE_THE_PLATE_MM,
        gradient: { x: 0, y: 0 },
      },
      order: EARLIER_THAN_EVERY_BODY,
    }

    const regions = hiddenRegions(surface, placedOf(project, gentleLegA.id))

    const region = regions.find((candidate) =>
      pointInPolygon(POINT_UNDER_THE_MIDDLE_OF_LEG_A, candidate),
    )
    expect(leftmostX(region ?? [])).toBeCloseTo(
      LEVEL_SURFACE_ABOVE_THE_PLATE_MM / SLOPE_TOLERANCE,
      BAND_EDGE_PRECISION_DIGITS,
    )
  })
})
