import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { planSurfaceUv, wallFaceUv, type SurfaceTiling } from './surface-uv'

const SQUARE_TILE: SurfaceTiling = { tileSize: { width: 600, height: 600 }, rotationDeg: 0 }
const HALF_METER_TILE: SurfaceTiling = {
  tileSize: { width: 500, height: 500 },
  rotationDeg: 0,
}
const FACING_PLAN_DOWN: Point = { x: 0, y: -1 }
const FACING_PLAN_UP: Point = { x: 0, y: 1 }

describe('the texture coordinate of a surface point', () => {
  it('measures a wall face in tiles from the plan origin and the world datum', () => {
    const uv = wallFaceUv({ plan: { x: 1200, y: 0 }, height: 300 }, FACING_PLAN_DOWN, SQUARE_TILE)

    expect(uv.u).toBeCloseTo(2)
    expect(uv.v).toBeCloseTo(-0.5)
  })

  it('runs left to right for a viewer who faces the wall', () => {
    const uv = wallFaceUv({ plan: { x: 1200, y: 0 }, height: 300 }, FACING_PLAN_UP, SQUARE_TILE)

    expect(uv.u).toBeCloseTo(-2)
  })

  it('continues across collinear walls', () => {
    const slantedFace: Point = { x: 0.6, y: -0.8 }
    const endOfFirstWall = wallFaceUv(
      { plan: { x: 800, y: 1600 }, height: 300 },
      slantedFace,
      HALF_METER_TILE,
    )
    const pointOnNextWall = wallFaceUv(
      { plan: { x: 1600, y: 2200 }, height: 300 },
      slantedFace,
      HALF_METER_TILE,
    )

    expect(pointOnNextWall.u - endOfFirstWall.u).toBeCloseTo(2)
  })

  it('runs left to right on a wall that faces east or west', () => {
    const atPlanY1200 = { plan: { x: 0, y: 1200 }, height: 0 }

    expect(wallFaceUv(atPlanY1200, { x: 1, y: 0 }, SQUARE_TILE).u).toBeCloseTo(2)
    expect(wallFaceUv(atPlanY1200, { x: -1, y: 0 }, SQUARE_TILE).u).toBeCloseTo(-2)
  })

  it('does not stretch on a slanted wall', () => {
    const slantedFace: Point = { x: 0.6, y: -0.8 }
    const start = wallFaceUv({ plan: { x: 0, y: 0 }, height: 0 }, slantedFace, HALF_METER_TILE)
    const end = wallFaceUv({ plan: { x: 800, y: 600 }, height: 0 }, slantedFace, HALF_METER_TILE)

    expect(end.u - start.u).toBeCloseTo(2)
    expect(end.v - start.v).toBeCloseTo(0)
  })

  it('lines courses up across stories', () => {
    const uv = wallFaceUv({ plan: { x: 0, y: 0 }, height: 3300 }, FACING_PLAN_DOWN, SQUARE_TILE)

    expect(uv.v).toBeCloseTo(-5.5)
  })

  it('spans a 2100 mm door in three and a half tiles', () => {
    const floor = wallFaceUv({ plan: { x: 0, y: 0 }, height: 0 }, FACING_PLAN_DOWN, SQUARE_TILE)
    const head = wallFaceUv({ plan: { x: 0, y: 0 }, height: 2100 }, FACING_PLAN_DOWN, SQUARE_TILE)

    expect(floor.v - head.v).toBeCloseTo(3.5)
  })

  it('does not stretch on a short wall', () => {
    const start = wallFaceUv({ plan: { x: 0, y: 0 }, height: 0 }, FACING_PLAN_DOWN, SQUARE_TILE)
    const end = wallFaceUv({ plan: { x: 900, y: 0 }, height: 0 }, FACING_PLAN_DOWN, SQUARE_TILE)

    expect(end.u - start.u).toBeCloseTo(1.5)
  })

  it('uses the tile width along the wall and the tile height up the wall', () => {
    const wideTile: SurfaceTiling = { tileSize: { width: 1200, height: 600 }, rotationDeg: 0 }

    const uv = wallFaceUv({ plan: { x: 1200, y: 0 }, height: 600 }, FACING_PLAN_DOWN, wideTile)

    expect(uv.u).toBeCloseTo(1)
    expect(uv.v).toBeCloseTo(-1)
  })

  it('turns the image a quarter turn at rotation 90', () => {
    const quarterTurn: SurfaceTiling = { tileSize: { width: 600, height: 600 }, rotationDeg: 90 }
    const origin = wallFaceUv({ plan: { x: 0, y: 0 }, height: 0 }, FACING_PLAN_DOWN, quarterTurn)
    const higher = wallFaceUv({ plan: { x: 0, y: 0 }, height: 600 }, FACING_PLAN_DOWN, quarterTurn)
    const along = wallFaceUv({ plan: { x: 600, y: 0 }, height: 0 }, FACING_PLAN_DOWN, quarterTurn)

    expect(higher.u - origin.u).toBeCloseTo(1)
    expect(higher.v - origin.v).toBeCloseTo(0)
    expect(along.v - origin.v).toBeCloseTo(1)
    expect(along.u - origin.u).toBeCloseTo(0)
  })

  it('keeps the tile width on the image width after a quarter turn', () => {
    const wideTurned: SurfaceTiling = { tileSize: { width: 1200, height: 600 }, rotationDeg: 90 }
    const origin = wallFaceUv({ plan: { x: 0, y: 0 }, height: 0 }, FACING_PLAN_DOWN, wideTurned)
    const higher = wallFaceUv({ plan: { x: 0, y: 0 }, height: 1200 }, FACING_PLAN_DOWN, wideTurned)
    const along = wallFaceUv({ plan: { x: 600, y: 0 }, height: 0 }, FACING_PLAN_DOWN, wideTurned)

    expect(higher.u - origin.u).toBeCloseTo(1)
    expect(higher.v - origin.v).toBeCloseTo(0)
    expect(along.v - origin.v).toBeCloseTo(1)
    expect(along.u - origin.u).toBeCloseTo(0)
  })

  it('maps a floor like the ground plane', () => {
    const uv = planSurfaceUv({ x: 1200, y: 300 }, 'up', SQUARE_TILE)

    expect(uv.u).toBeCloseTo(2)
    expect(uv.v).toBeCloseTo(0.5)
  })

  it('mirrors the first axis on a ceiling', () => {
    const uv = planSurfaceUv({ x: 1200, y: 300 }, 'down', SQUARE_TILE)

    expect(uv.u).toBeCloseTo(-2)
    expect(uv.v).toBeCloseTo(0.5)
  })
})
