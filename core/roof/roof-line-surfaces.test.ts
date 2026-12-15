import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { mainRoof, oneStory, placedOf } from './joined-roof-samples-test-support'
import type { RoofPoint } from './roof-body'
import { bodySurfacesOf, visibleSurfaceHolding } from './roof-line-surfaces'

const SOUTH_EAVE_Y_MM = -400
const SOUTH_EAVE_HEIGHT_MM = 2500
const FAR_SOUTH_OF_THE_ROOF_MM = -5000
const SOUTH_EAVE_START_X_MM = 1000
const SOUTH_EAVE_END_X_MM = 2000
const POINT_UNDER_THE_SOUTH_PLANE = { x: 1500, y: -200 }
// The main roof is 1000 mm in from its south and west eaves where those two hip planes meet.
const SOUTH_AND_WEST_PLANES_MEET_AT_MM = 1000

const main = bodySurfacesOf(placedOf(oneStory([mainRoof()]), mainRoof().id))

/** An edge along the south eave of the main roof, which only its south plane holds. */
const SOUTH_EAVE_EDGE: [RoofPoint, RoofPoint] = [
  { x: SOUTH_EAVE_START_X_MM, y: SOUTH_EAVE_Y_MM, height: SOUTH_EAVE_HEIGHT_MM },
  { x: SOUTH_EAVE_END_X_MM, y: SOUTH_EAVE_Y_MM, height: SOUTH_EAVE_HEIGHT_MM },
]

describe('visibleSurfaceHolding of the main roof alone', () => {
  it('gives the south plane at a point under it that the south eave edge lies on', () => {
    const point: Point = POINT_UNDER_THE_SOUTH_PLANE

    const surface = visibleSurfaceHolding([main], SOUTH_EAVE_EDGE, point)

    expect(surface?.plane).toBe(main.planes[0])
  })

  it('gives no surface at a point outside the footprint, though a plane there would hold the edge', () => {
    const point: Point = { x: 1500, y: FAR_SOUTH_OF_THE_ROOF_MM }

    expect(visibleSurfaceHolding([main], SOUTH_EAVE_EDGE, point)).toBeUndefined()
  })

  it('keeps the earlier of two planes at the same height at the point, on the hip between them', () => {
    const point: Point = {
      x: SOUTH_AND_WEST_PLANES_MEET_AT_MM,
      y: SOUTH_AND_WEST_PLANES_MEET_AT_MM,
    }

    const surface = visibleSurfaceHolding([main], SOUTH_EAVE_EDGE, point)

    expect(surface?.plane).toBe(main.planes[0])
    const southSurface = visibleSurfaceHolding([main], SOUTH_EAVE_EDGE, POINT_UNDER_THE_SOUTH_PLANE)
    expect(main.planes[0]).toBe(southSurface?.plane)
  })
})
