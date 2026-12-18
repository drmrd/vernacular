import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { polygonArea } from './polygon'
import { regionsArea, subtractFootprints, type PlanRegion } from './region-difference'

const ROOM_WIDTH_MM = 6000
const ROOM_DEPTH_MM = 4000
const STACK_SIZE_MM = 610
const HALF_STACK_MM = STACK_SIZE_MM / 2
const ROOM_AREA_MM2 = ROOM_WIDTH_MM * ROOM_DEPTH_MM
const AREA_TOLERANCE_MM2 = 1e-6

function squareAround(center: Point, size: number): Point[] {
  const half = size / 2
  return [
    { x: center.x - half, y: center.y - half },
    { x: center.x + half, y: center.y - half },
    { x: center.x + half, y: center.y + half },
    { x: center.x - half, y: center.y + half },
  ]
}

const room: PlanRegion = {
  outline: [
    { x: 0, y: 0 },
    { x: ROOM_WIDTH_MM, y: 0 },
    { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
    { x: 0, y: ROOM_DEPTH_MM },
  ],
  holes: [],
}

function onlyRegion(regions: readonly PlanRegion[]): PlanRegion {
  const [region] = regions
  if (regions.length !== 1 || region === undefined) {
    throw new Error(`expected exactly one region, got ${regions.length}`)
  }
  return region
}

function expectWindingConvention(regions: readonly PlanRegion[]): void {
  for (const region of regions) {
    expect(polygonArea(region.outline)).toBeGreaterThan(0)
    for (const hole of region.holes) {
      expect(polygonArea(hole)).toBeLessThan(0)
    }
  }
}

describe('subtractFootprints', () => {
  it('leaves one clockwise hole when the footprint lies wholly inside the region', () => {
    const footprint = squareAround({ x: 3000, y: 2000 }, STACK_SIZE_MM)

    const result = subtractFootprints(room, [footprint])

    const [hole] = onlyRegion(result).holes
    expect(onlyRegion(result).holes).toHaveLength(1)
    expect(Math.abs(polygonArea(hole ?? []))).toBeCloseTo(STACK_SIZE_MM ** 2, 6)
    expect(regionsArea(result)).toBeCloseTo(ROOM_AREA_MM2 - STACK_SIZE_MM ** 2, 6)
    expect(ROOM_AREA_MM2 - STACK_SIZE_MM ** 2).toBe(24_000_000 - 372_100)
    expectWindingConvention(result)
  })

  it('leaves an eight-corner notch with no hole when the footprint crosses the outline', () => {
    const footprint = squareAround({ x: 3000, y: ROOM_DEPTH_MM }, STACK_SIZE_MM)
    const overlapMm2 = STACK_SIZE_MM * HALF_STACK_MM

    const result = subtractFootprints(room, [footprint])

    expect(onlyRegion(result).holes).toHaveLength(0)
    const expectedOutline: Point[] = [
      { x: 0, y: 0 },
      { x: ROOM_WIDTH_MM, y: 0 },
      { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
      { x: 3000 + HALF_STACK_MM, y: ROOM_DEPTH_MM },
      { x: 3000 + HALF_STACK_MM, y: ROOM_DEPTH_MM - HALF_STACK_MM },
      { x: 3000 - HALF_STACK_MM, y: ROOM_DEPTH_MM - HALF_STACK_MM },
      { x: 3000 - HALF_STACK_MM, y: ROOM_DEPTH_MM },
      { x: 0, y: ROOM_DEPTH_MM },
    ]
    const outline = onlyRegion(result).outline
    expect(outline).toHaveLength(expectedOutline.length)
    expectedOutline.forEach((corner, index) => {
      expect(outline[index]?.x).toBeCloseTo(corner.x, 6)
      expect(outline[index]?.y).toBeCloseTo(corner.y, 6)
    })
    expect(regionsArea(result)).toBeCloseTo(ROOM_AREA_MM2 - overlapMm2, 6)
    expectWindingConvention(result)
  })

  it('returns the region as given when the footprint is disjoint from it', () => {
    const footprint = squareAround({ x: 9000, y: 2000 }, STACK_SIZE_MM)

    const result = subtractFootprints(room, [footprint])

    expect(result).toEqual([room])
  })

  it('returns the region as given when there are no footprints', () => {
    expect(subtractFootprints(room, [])).toEqual([room])
  })
})

describe('regionsArea', () => {
  it('sums the outline areas of the pieces minus the area of their holes', () => {
    const hole = squareAround({ x: 3000, y: 2000 }, STACK_SIZE_MM).reverse()
    const withHole: PlanRegion = { outline: room.outline, holes: [hole] }
    const other: PlanRegion = {
      outline: [
        { x: 10_000, y: 0 },
        { x: 11_000, y: 0 },
        { x: 11_000, y: 1000 },
        { x: 10_000, y: 1000 },
      ],
      holes: [],
    }

    const area = regionsArea([withHole, other])

    expect(Math.abs(area - (ROOM_AREA_MM2 - STACK_SIZE_MM ** 2 + 1_000_000))).toBeLessThan(
      AREA_TOLERANCE_MM2,
    )
  })
})
