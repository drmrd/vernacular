import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { polygonArea } from './polygon'
import { regionsArea, subtractFootprints, type PlanRegion } from './region-difference'
import { LENGTH_TOLERANCE_MM, snapPointToDerivedGrid } from './tolerance'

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

function rotateAbout(points: readonly Point[], pivot: Point, radians: number): Point[] {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return points.map(({ x, y }) => ({
    x: pivot.x + (x - pivot.x) * cos - (y - pivot.y) * sin,
    y: pivot.y + (x - pivot.x) * sin + (y - pivot.y) * cos,
  }))
}

function allRings(regions: readonly PlanRegion[]): (readonly Point[])[] {
  return regions.flatMap((region) => [region.outline, ...region.holes])
}

function expectNoDuplicateCorners(rings: readonly (readonly Point[])[]): void {
  for (const ring of rings) {
    expect(ring.length).toBeGreaterThanOrEqual(3)
    ring.forEach((corner, index) => {
      ring.slice(index + 1).forEach((other) => {
        expect(Math.hypot(corner.x - other.x, corner.y - other.y)).toBeGreaterThan(
          LENGTH_TOLERANCE_MM,
        )
      })
    })
  }
}

const cornerHole = (x: number, y: number, size: number): Point[] =>
  squareAround({ x: x + size / 2, y: y + size / 2 }, size)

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

describe('subtractFootprints winding independence', () => {
  it('takes the same area out of the region for a clockwise footprint as for a counterclockwise one', () => {
    const inside = squareAround({ x: 3000, y: 2000 }, STACK_SIZE_MM).reverse()
    const crossing = squareAround({ x: 3000, y: ROOM_DEPTH_MM }, STACK_SIZE_MM).reverse()

    const insideResult = subtractFootprints(room, [inside])
    const crossingResult = subtractFootprints(room, [crossing])

    expect(onlyRegion(insideResult).holes).toHaveLength(1)
    expect(regionsArea(insideResult)).toBeCloseTo(ROOM_AREA_MM2 - STACK_SIZE_MM ** 2, 6)
    expect(onlyRegion(crossingResult).holes).toHaveLength(0)
    expect(regionsArea(crossingResult)).toBeCloseTo(
      ROOM_AREA_MM2 - STACK_SIZE_MM * HALF_STACK_MM,
      6,
    )
    expectWindingConvention(insideResult)
    expectWindingConvention(crossingResult)
  })

  it('still cuts the footprint out of a region whose outline is given clockwise', () => {
    const clockwiseRoom: PlanRegion = { outline: [...room.outline].reverse(), holes: [] }
    const footprint = squareAround({ x: 3000, y: ROOM_DEPTH_MM }, STACK_SIZE_MM)

    const result = subtractFootprints(clockwiseRoom, [footprint])

    expect(onlyRegion(result).holes).toHaveLength(0)
    expect(regionsArea(result)).toBeCloseTo(ROOM_AREA_MM2 - STACK_SIZE_MM * HALF_STACK_MM, 6)
    expectWindingConvention(result)
  })

  it('keeps a counterclockwise hole as a hole when a footprint cuts the outline elsewhere', () => {
    const holeSizeMm = 500
    const ccwHole = cornerHole(1000, 1000, holeSizeMm)
    const withHole: PlanRegion = { outline: room.outline, holes: [ccwHole] }
    const footprint = squareAround({ x: 4500, y: ROOM_DEPTH_MM }, STACK_SIZE_MM)

    const result = subtractFootprints(withHole, [footprint])

    expect(onlyRegion(result).holes).toHaveLength(1)
    expect(regionsArea(result)).toBeCloseTo(
      ROOM_AREA_MM2 - holeSizeMm ** 2 - STACK_SIZE_MM * HALF_STACK_MM,
      6,
    )
    expectWindingConvention(result)
  })
})

describe('subtractFootprints holes and flush edges', () => {
  it('gives each hole to the piece that contains it when the footprint divides the region', () => {
    const divider = [
      { x: 2695, y: -500 },
      { x: 3305, y: -500 },
      { x: 3305, y: ROOM_DEPTH_MM + 500 },
      { x: 2695, y: ROOM_DEPTH_MM + 500 },
    ]
    const leftHole = squareAround({ x: 1000, y: 2000 }, 400).reverse()
    const rightHole = squareAround({ x: 5000, y: 1000 }, 300).reverse()
    const withHoles: PlanRegion = { outline: room.outline, holes: [leftHole, rightHole] }

    const result = subtractFootprints(withHoles, [divider])

    expect(result).toHaveLength(2)
    const sorted = [...result].sort((a, b) => (a.outline[0]?.x ?? 0) - (b.outline[0]?.x ?? 0))
    const [left, right] = sorted
    expect(left?.holes.map((hole) => Math.abs(polygonArea(hole)))).toEqual([400 ** 2])
    expect(right?.holes.map((hole) => Math.abs(polygonArea(hole)))).toEqual([300 ** 2])
    expect(regionsArea(result)).toBeCloseTo(
      ROOM_AREA_MM2 - 610 * ROOM_DEPTH_MM - 400 ** 2 - 300 ** 2,
      6,
    )
    expectWindingConvention(result)
  })

  it('merges a footprint that overlaps an existing hole into one larger hole', () => {
    const existing = squareAround({ x: 2800, y: 2000 }, 500).reverse()
    const withHole: PlanRegion = { outline: room.outline, holes: [existing] }
    const footprint = squareAround({ x: 3100, y: 2000 }, 500)

    const result = subtractFootprints(withHole, [footprint])

    const [hole] = onlyRegion(result).holes
    expect(onlyRegion(result).holes).toHaveLength(1)
    expect(Math.abs(polygonArea(hole ?? []))).toBeCloseTo(500 * 800, 6)
    expect(regionsArea(result)).toBeCloseTo(ROOM_AREA_MM2 - 500 * 800, 6)
    expectNoDuplicateCorners(allRings(result))
    expectWindingConvention(result)
  })

  it.each([
    ['listed from its first corner', (corners: Point[]) => corners],
    [
      'listed from another corner',
      (corners: Point[]) => [...corners.slice(2), ...corners.slice(0, 2)],
    ],
    ['listed clockwise', (corners: Point[]) => [...corners].reverse()],
  ])(
    'leaves no duplicate corner when a corner footprint lies flush along two walls, %s',
    (_name, order) => {
      const footprint = order(squareAround({ x: HALF_STACK_MM, y: HALF_STACK_MM }, STACK_SIZE_MM))

      const result = subtractFootprints(room, [footprint])

      expect(onlyRegion(result).outline).toHaveLength(6)
      expect(onlyRegion(result).holes).toHaveLength(0)
      expect(regionsArea(result)).toBeCloseTo(ROOM_AREA_MM2 - STACK_SIZE_MM ** 2, 6)
      expectNoDuplicateCorners(allRings(result))
      expectWindingConvention(result)
    },
  )

  it('leaves one four-corner piece when the footprint runs flush from wall to wall', () => {
    const band = [
      { x: 0, y: ROOM_DEPTH_MM - STACK_SIZE_MM },
      { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM - STACK_SIZE_MM },
      { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
      { x: 0, y: ROOM_DEPTH_MM },
    ]

    const result = subtractFootprints(room, [band])

    expect(onlyRegion(result).outline).toHaveLength(4)
    expect(regionsArea(result)).toBeCloseTo(ROOM_WIDTH_MM * (ROOM_DEPTH_MM - STACK_SIZE_MM), 6)
    expectNoDuplicateCorners(allRings(result))
  })
})

describe('subtractFootprints crossing coordinates', () => {
  it.each([13, 30, 47, 61])(
    'puts every crossing on the derived coordinate grid for a footprint turned %i degrees',
    (degrees) => {
      const pivot = { x: 3304.9, y: ROOM_DEPTH_MM }
      const turned = rotateAbout(
        squareAround(pivot, STACK_SIZE_MM),
        pivot,
        (degrees * Math.PI) / 180,
      )

      const result = subtractFootprints(room, [turned])

      for (const corner of allRings(result).flat()) {
        expect(corner).toEqual(snapPointToDerivedGrid(corner))
      }
    },
  )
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
