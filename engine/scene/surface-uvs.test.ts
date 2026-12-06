import { describe, expect, it } from 'vitest'

import { planToWorld, wallFaceUv } from '../../core'
import type { Point } from '../../core'
import type { SurfaceImagePlacement } from '../materials/material-provider'

import { wallFaceUvs } from './surface-uvs'

const TILE = 600
const PLACEMENT: SurfaceImagePlacement = {
  tileSize: { width: TILE, height: TILE },
  rotationDeg: 0,
  floorElevation: 0,
}
const FACING_NORTH: Point = { x: 0, y: -1 }
// Its rightward axis is plan +y, so plan y alone sets u.
const FACING_EAST: Point = { x: 1, y: 0 }
const PRECISION = 6

const worldPositions = (...points: { plan: Point; height: number }[]): number[] =>
  points.flatMap(({ plan, height }) => {
    const world = planToWorld(plan, height)
    return [world.x, world.y, world.z]
  })

describe('wallFaceUvs', () => {
  it('gives two numbers per vertex, in vertex order', () => {
    const positions = worldPositions(
      { plan: { x: 0, y: 0 }, height: 0 },
      { plan: { x: 1200, y: 0 }, height: 300 },
      { plan: { x: 2400, y: 0 }, height: 600 },
    )

    const uvs = wallFaceUvs(positions, FACING_NORTH, PLACEMENT)

    expect(uvs).toHaveLength(6)
    expect(uvs[2]).toBeCloseTo(2, PRECISION)
    expect(uvs[3]).toBeCloseTo(-0.5, PRECISION)
    expect(uvs[4]).toBeCloseTo(4, PRECISION)
    expect(uvs[5]).toBeCloseTo(-1, PRECISION)
  })

  it('measures each vertex like the tile coordinate of its plan point and height', () => {
    const plan = { x: 3300, y: 450 }

    const uvs = wallFaceUvs(worldPositions({ plan, height: 1700 }), FACING_EAST, PLACEMENT)

    const expected = wallFaceUv({ plan, height: 1700 }, FACING_EAST, PLACEMENT)
    expect(uvs[0]).toBeCloseTo(expected.u, PRECISION)
    expect(uvs[1]).toBeCloseTo(expected.v, PRECISION)
    expect(uvs[0]).toBeCloseTo(0.75, PRECISION)
  })

  it('adds the floor elevation to the height of every vertex', () => {
    const positions = worldPositions({ plan: { x: 1200, y: 0 }, height: 300 })

    const [, upstairs = 0] = wallFaceUvs(positions, FACING_NORTH, {
      ...PLACEMENT,
      floorElevation: 3000,
    })

    expect(upstairs).toBeCloseTo(-5.5, PRECISION)
  })
})
