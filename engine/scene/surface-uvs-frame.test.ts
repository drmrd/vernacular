import { describe, expect, it } from 'vitest'

import { planToWorld } from '../../core'
import type { Point, SurfaceFrame, SurfaceTiling } from '../../core'

import { frameSurfaceUvs } from './surface-uvs'

const TILING: SurfaceTiling = { tileSize: { width: 1000, height: 1000 }, rotationDeg: 0 }
const PRECISION = 4
const PLATE_HEIGHT = 2700
const SLOPE_UNIT_Y = 0.894427
const SLOPE_UNIT_HEIGHT = 0.447214

// The south plane of the sample hip roof: pitch 0.5 over a plate at 2700 mm.
const SOUTH_PLANE: SurfaceFrame = {
  origin: { x: 0, y: 0, height: PLATE_HEIGHT },
  uAxis: { x: 1, y: 0, height: 0 },
  vAxis: { x: 0, y: SLOPE_UNIT_Y, height: SLOPE_UNIT_HEIGHT },
}

const worldPositions = (...points: { plan: Point; height: number }[]): number[] =>
  points.flatMap(({ plan, height }) => {
    const world = planToWorld(plan, height)
    return [world.x, world.y, world.z]
  })

describe('frameSurfaceUvs', () => {
  it('gives the tile coordinate of the plan point and height of a vertex on the frame', () => {
    const positions = worldPositions({ plan: { x: 5000, y: 3000 }, height: 4200 })

    const uvs = frameSurfaceUvs(positions, SOUTH_PLANE, TILING)

    expect(uvs[0]).toBeCloseTo(5, PRECISION)
    expect(uvs[1]).toBeCloseTo(-3.3541, PRECISION)
  })

  it('maps the frame origin to the origin of the texture', () => {
    const positions = worldPositions({ plan: { x: 0, y: 0 }, height: PLATE_HEIGHT })

    const uvs = frameSurfaceUvs(positions, SOUTH_PLANE, TILING)

    expect(uvs[0]).toBeCloseTo(0, PRECISION)
    expect(uvs[1]).toBeCloseTo(0, PRECISION)
  })

  it('gives two numbers per vertex, in vertex order', () => {
    const positions = worldPositions(
      { plan: { x: 0, y: 0 }, height: PLATE_HEIGHT },
      { plan: { x: 2000, y: 0 }, height: PLATE_HEIGHT },
      { plan: { x: 5000, y: 3000 }, height: 4200 },
    )

    const uvs = frameSurfaceUvs(positions, SOUTH_PLANE, TILING)

    expect(uvs).toBeInstanceOf(Float32Array)
    expect(uvs).toHaveLength(6)
    expect(uvs[2]).toBeCloseTo(2, PRECISION)
    expect(uvs[4]).toBeCloseTo(5, PRECISION)
  })
})
