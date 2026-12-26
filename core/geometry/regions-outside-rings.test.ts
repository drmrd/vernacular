import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { pointInRegion, regionsArea, type PlanRegion } from './region-difference'
import { regionsOutsideRings } from './regions-outside-rings'
import { onlyRegion, rectangle, sortedCorners } from './testing/region-fixtures'

const OUTLINE = rectangle({ x: 0, y: 0 }, 4000, 3000)
const OUTLINE_AREA_MM2 = 4000 * 3000
const AREA_TOLERANCE_MM2 = 1

function expectArea(regions: readonly PlanRegion[], expected: number): void {
  expect(Math.abs(regionsArea(regions) - expected)).toBeLessThan(AREA_TOLERANCE_MM2)
}

function isLeft(regions: readonly PlanRegion[], point: Point): boolean {
  return regions.some((region) => pointInRegion(point, region))
}

describe('regionsOutsideRings', () => {
  it('gives the outline with the rings as its holes, as they are, when the rings lie apart', () => {
    const rings = [
      rectangle({ x: 500, y: 500 }, 1000, 1000),
      rectangle({ x: 2500, y: 1500 }, 500, 500).reverse(),
    ]

    expect(regionsOutsideRings(OUTLINE, rings)).toEqual([{ outline: OUTLINE, holes: rings }])
  })

  it('cuts away only the part of a ring that lies in the outline', () => {
    const ell: Point[] = [
      { x: 3000, y: -500 },
      { x: 5000, y: -500 },
      { x: 5000, y: 2000 },
      { x: 3500, y: 2000 },
      { x: 3500, y: 500 },
      { x: 3000, y: 500 },
    ]

    const region = onlyRegion(regionsOutsideRings(OUTLINE, [ell]))

    expect(region.holes).toEqual([])
    expectArea([region], OUTLINE_AREA_MM2 - 1000 * 500 - 500 * 1500)
  })

  it('cuts away two rings that touch along a side', () => {
    const west = rectangle({ x: 1000, y: 1000 }, 1000, 1000)
    const east = rectangle({ x: 2000, y: 1000 }, 1000, 1000)

    const regions = regionsOutsideRings(OUTLINE, [west, east])

    expect(regions).toHaveLength(1)
    expectArea(regions, OUTLINE_AREA_MM2 - 2 * 1000 * 1000)
    expect(isLeft(regions, { x: 1500, y: 1500 })).toBe(false)
    expect(isLeft(regions, { x: 2500, y: 1500 })).toBe(false)
  })

  it('counts a ring inside another ring once', () => {
    const around = rectangle({ x: 1000, y: 500 }, 2000, 2000)
    const within = rectangle({ x: 1500, y: 1000 }, 500, 500)

    const regions = regionsOutsideRings(OUTLINE, [around, within])

    expectArea(regions, OUTLINE_AREA_MM2 - 2000 * 2000)
    expect(isLeft(regions, { x: 1750, y: 1250 })).toBe(false)
  })

  it('gives each part of the outline that a ring divides', () => {
    const across = rectangle({ x: 1500, y: -500 }, 1000, 4000)

    const outlines = regionsOutsideRings(OUTLINE, [across]).map(({ outline }) =>
      sortedCorners(outline),
    )

    expect(outlines).toHaveLength(2)
    expect(outlines).toContainEqual(sortedCorners(rectangle({ x: 0, y: 0 }, 1500, 3000)))
    expect(outlines).toContainEqual(sortedCorners(rectangle({ x: 2500, y: 0 }, 1500, 3000)))
  })

  it('leaves nothing of an outline that a ring holds whole', () => {
    const around = rectangle({ x: -100, y: -100 }, 4200, 3200)

    expect(regionsOutsideRings(OUTLINE, [around])).toEqual([])
  })
})
