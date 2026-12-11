import { describe, expect, it } from 'vitest'
import { frameSurfaceUv, type SurfaceFrame, type SurfacePoint } from './surface-frame'
import type { SurfaceTiling } from './surface-uv'

const SLOPE_PER_UNIT_RUN = Math.sqrt(1.25)
const SLOPED_FRAME: SurfaceFrame = {
  origin: { x: 0, y: 0, height: 2700 },
  uAxis: { x: 1, y: 0, height: 0 },
  vAxis: { x: 0, y: 1 / SLOPE_PER_UNIT_RUN, height: 0.5 / SLOPE_PER_UNIT_RUN },
}
const UP_THE_SLOPE: SurfacePoint = { x: 5000, y: 3000, height: 4200 }
const METER_TILE: SurfaceTiling = { tileSize: { width: 1000, height: 1000 }, rotationDeg: 0 }
const DIGITS = 4

describe('the texture coordinate of a point on a framed surface', () => {
  it('puts the frame origin at the texture origin', () => {
    const uv = frameSurfaceUv(SLOPED_FRAME.origin, SLOPED_FRAME, METER_TILE)

    expect(uv.u).toBeCloseTo(0, DIGITS)
    expect(uv.v).toBeCloseTo(0, DIGITS)
  })

  it('measures tiles along the frame axes and counts up the surface as negative v', () => {
    const uv = frameSurfaceUv(UP_THE_SLOPE, SLOPED_FRAME, METER_TILE)

    expect(uv.u).toBeCloseTo(5, DIGITS)
    expect(uv.v).toBeCloseTo(-3.3541, DIGITS)
  })

  it('divides each axis by its own tile dimension', () => {
    const tallTile: SurfaceTiling = { tileSize: { width: 500, height: 2000 }, rotationDeg: 0 }

    const uv = frameSurfaceUv(UP_THE_SLOPE, SLOPED_FRAME, tallTile)

    expect(uv.u).toBeCloseTo(10, DIGITS)
    expect(uv.v).toBeCloseTo(-1.67705, DIGITS)
  })

  it('turns the texture by the rotation in degrees', () => {
    const quarterTurn: SurfaceTiling = { ...METER_TILE, rotationDeg: 90 }

    const uv = frameSurfaceUv(UP_THE_SLOPE, SLOPED_FRAME, quarterTurn)

    expect(uv.u).toBeCloseTo(3.3541, DIGITS)
    expect(uv.v).toBeCloseTo(5, DIGITS)
  })

  it('measures from an origin away from the plan origin in x, y, and height', () => {
    const slope = Math.sqrt(5)
    const eastFrame: SurfaceFrame = {
      origin: { x: 10000, y: 2000, height: 2700 },
      uAxis: { x: 0, y: 1, height: 0 },
      vAxis: { x: -2 / slope, y: 0, height: 1 / slope },
    }
    const point: SurfacePoint = { x: 9000, y: 5000, height: 4200 }

    const uv = frameSurfaceUv(point, eastFrame, METER_TILE)

    // Offset (-1000, 3000, 1500): u = 3000 / 1000 = 3.
    // Up the surface = (1000 * 2 + 1500) / sqrt(5) = 1565.248 mm, so v = -1.565248.
    expect(uv.u).toBeCloseTo(3, DIGITS)
    expect(uv.v).toBeCloseTo(-1.565248, DIGITS)
  })

  it('gives a positive v to a point below the origin line', () => {
    const below: SurfacePoint = { x: 0, y: -400, height: 2500 }

    const uv = frameSurfaceUv(below, SLOPED_FRAME, METER_TILE)

    expect(uv.v).toBeCloseTo(0.44721, DIGITS)
  })
})
