import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { polygonArea } from './polygon'
import { regionsArea, subtractFootprints, type PlanRegion } from './region-difference'
import { LENGTH_TOLERANCE_MM } from './tolerance'

const ROOM_WIDTH_MM = 6000
const ROOM_DEPTH_MM = 4000
const ROOM_AREA_MM2 = ROOM_WIDTH_MM * ROOM_DEPTH_MM
const STACK_SIZE_MM = 610
const STACK_AREA_MM2 = STACK_SIZE_MM ** 2
const SHORT_OF_FACE_MM = 0.0005
const RELATIVE_AREA_ERROR = 1e-6
const NOTCH_CORNERS = 8
const ROOM_CORNERS = 4

function rectangle(min: Point, width: number, height: number): Point[] {
  return [
    { x: min.x, y: min.y },
    { x: min.x + width, y: min.y },
    { x: min.x + width, y: min.y + height },
    { x: min.x, y: min.y + height },
  ]
}

function squareAround(center: Point, size: number): Point[] {
  return rectangle({ x: center.x - size / 2, y: center.y - size / 2 }, size, size)
}

function sortedCorners(ring: readonly Point[]): Point[] {
  return [...ring].sort((a, b) => a.x - b.x || a.y - b.y)
}

function regionOf(width: number, depth: number): PlanRegion {
  return { outline: rectangle({ x: 0, y: 0 }, width, depth), holes: [] }
}

const room = regionOf(ROOM_WIDTH_MM, ROOM_DEPTH_MM)

function onlyRegion(regions: readonly PlanRegion[]): PlanRegion {
  const [region] = regions
  if (regions.length !== 1 || region === undefined) {
    throw new Error(`expected exactly one region, got ${regions.length}`)
  }
  return region
}

function expectAreaWithinRelativeError(regions: readonly PlanRegion[], expected: number): void {
  expect(Math.abs(regionsArea(regions) - expected) / expected).toBeLessThan(RELATIVE_AREA_ERROR)
}

function expectDistinctCorners(ring: readonly Point[]): void {
  ring.forEach((corner, index) => {
    ring.slice(index + 1).forEach((other) => {
      expect(Math.hypot(corner.x - other.x, corner.y - other.y)).toBeGreaterThan(
        LENGTH_TOLERANCE_MM,
      )
    })
  })
}

describe('subtractFootprints for a footprint flush with a region edge', () => {
  it.each([0, SHORT_OF_FACE_MM])(
    'leaves one notch with no sliver and no hole when the stack stops %f mm inside the north edge',
    (gapMm) => {
      const stack = rectangle({ x: 2695, y: gapMm }, STACK_SIZE_MM, STACK_SIZE_MM)

      const result = subtractFootprints(room, [stack])

      const piece = onlyRegion(result)
      expect(piece.holes).toHaveLength(0)
      expect(piece.outline).toHaveLength(NOTCH_CORNERS)
      expectDistinctCorners(piece.outline)
      expectAreaWithinRelativeError(result, ROOM_AREA_MM2 - STACK_AREA_MM2)
    },
  )
})

describe('subtractFootprints for a footprint that touches the region only from outside', () => {
  it.each([
    ['along an edge', { x: ROOM_WIDTH_MM, y: 1695 }],
    ['at a single corner', { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM }],
  ])('leaves the region unchanged when the stack touches it %s', (_name, min) => {
    const stack = rectangle(min, STACK_SIZE_MM, STACK_SIZE_MM)

    const result = subtractFootprints(room, [stack])

    const piece = onlyRegion(result)
    expect(piece.holes).toHaveLength(0)
    expect(piece.outline).toHaveLength(ROOM_CORNERS)
    expect(polygonArea(piece.outline)).toBeCloseTo(ROOM_AREA_MM2, 6)
    expect(regionsArea(result)).toBeCloseTo(ROOM_AREA_MM2, 6)
  })
})

describe('subtractFootprints for a footprint that crosses the region from side to side', () => {
  it('leaves two pieces whose areas add up to the region less the strip', () => {
    const widthMm = 2000
    const depthMm = 1500
    const strip = rectangle({ x: 695, y: -100 }, STACK_SIZE_MM, depthMm + 200)

    const result = subtractFootprints(regionOf(widthMm, depthMm), [strip])

    expect(result).toHaveLength(2)
    result.forEach((piece) => {
      expect(piece.holes).toHaveLength(0)
      expect(polygonArea(piece.outline)).toBeCloseTo(695 * depthMm, 6)
    })
    expect(regionsArea(result)).toBeCloseTo((widthMm - STACK_SIZE_MM) * depthMm, 6)
  })
})

describe('subtractFootprints for several footprints', () => {
  it.each([
    ['side by side', { x: 3100, y: 2000 }, 610 * 910],
    ['offset diagonally', { x: 3100, y: 2300 }, 2 * STACK_AREA_MM2 - 310 * 310],
  ])('takes out the union of two overlapping stacks %s as one hole', (_name, second, union) => {
    const stacks = [squareAround({ x: 2800, y: 2000 }, STACK_SIZE_MM), squareAround(second, 610)]

    const result = subtractFootprints(room, stacks)

    const piece = onlyRegion(result)
    expect(piece.holes).toHaveLength(1)
    expect(Math.abs(polygonArea(piece.holes[0] ?? []))).toBeCloseTo(union, 6)
    expect(regionsArea(result)).toBeCloseTo(ROOM_AREA_MM2 - union, 6)
  })
})

const lShape: PlanRegion = {
  outline: [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 2000 },
    { x: 2000, y: 2000 },
    { x: 2000, y: 4000 },
    { x: 0, y: 4000 },
  ],
  holes: [],
}

describe('subtractFootprints where footprints merge into one hole', () => {
  const MERGED_HOLE_CORNERS: Point[] = [
    { x: 2495, y: 1695 },
    { x: 2495, y: 2305 },
    { x: 3405, y: 1695 },
    { x: 3405, y: 2305 },
  ]

  it('keeps only the four turning corners when two stacks side by side merge', () => {
    const stacks = [
      squareAround({ x: 2800, y: 2000 }, STACK_SIZE_MM),
      squareAround({ x: 3100, y: 2000 }, STACK_SIZE_MM),
    ]

    const piece = onlyRegion(subtractFootprints(room, stacks))

    expect(piece.holes).toHaveLength(1)
    expect(sortedCorners(piece.holes[0] ?? [])).toEqual(MERGED_HOLE_CORNERS)
  })

  it('keeps only the four turning corners when a stack overlaps an existing hole', () => {
    const existingHole = rectangle({ x: 2495, y: 1695 }, STACK_SIZE_MM, STACK_SIZE_MM).reverse()
    const stack = rectangle({ x: 2795, y: 1695 }, STACK_SIZE_MM, STACK_SIZE_MM)

    const piece = onlyRegion(
      subtractFootprints({ outline: room.outline, holes: [existingHole] }, [stack]),
    )

    expect(piece.holes).toHaveLength(1)
    expect(sortedCorners(piece.holes[0] ?? [])).toEqual(MERGED_HOLE_CORNERS)
  })
})

describe('subtractFootprints for corners that the input region did not have', () => {
  const roomWithStraightCorner: PlanRegion = {
    outline: [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 6000, y: 0 },
      { x: 6000, y: 4000 },
      { x: 0, y: 4000 },
    ],
    holes: [],
  }

  it('drops the corner where an earlier footprint joins a later one on a straight edge', () => {
    const footprints = [
      rectangle({ x: 1500, y: 2000 }, 300, 300),
      rectangle({ x: 1500, y: 1500 }, 1000, 500),
    ]

    const piece = onlyRegion(subtractFootprints(lShape, footprints))

    expect(piece.holes).toHaveLength(0)
    expect(sortedCorners(piece.outline)).toEqual(
      sortedCorners([
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 2000 },
        { x: 2500, y: 2000 },
        { x: 2500, y: 1500 },
        { x: 1500, y: 1500 },
        { x: 1500, y: 2300 },
        { x: 1800, y: 2300 },
        { x: 1800, y: 2000 },
        { x: 2000, y: 2000 },
        { x: 2000, y: 4000 },
        { x: 0, y: 4000 },
      ]),
    )
  })

  it('keeps a straight-through corner of the input region when a footprint cuts elsewhere', () => {
    const notchInSouthEdge = rectangle({ x: 2695, y: 3695 }, STACK_SIZE_MM, STACK_SIZE_MM)

    const piece = onlyRegion(subtractFootprints(roomWithStraightCorner, [notchInSouthEdge]))

    expect(sortedCorners(piece.outline)).toContainEqual({ x: 3000, y: 0 })
    expect(piece.outline).toHaveLength(NOTCH_CORNERS + 1)
  })

  it('keeps a straight-through corner of the input region when a footprint runs along its edge', () => {
    const alongNorthEdge = rectangle({ x: 2695, y: -STACK_SIZE_MM }, STACK_SIZE_MM, STACK_SIZE_MM)

    const piece = onlyRegion(subtractFootprints(roomWithStraightCorner, [alongNorthEdge]))

    expect(sortedCorners(piece.outline)).toEqual(sortedCorners(roomWithStraightCorner.outline))
  })
})

describe('subtractFootprints for corners that the input region turned at', () => {
  it('drops the corner of an existing hole that a stack abuts exactly, like an overlap', () => {
    const existingHole = rectangle({ x: 2495, y: 1695 }, STACK_SIZE_MM, STACK_SIZE_MM).reverse()
    const abuttingStack = rectangle({ x: 3105, y: 1695 }, STACK_SIZE_MM, STACK_SIZE_MM)

    const piece = onlyRegion(
      subtractFootprints({ outline: room.outline, holes: [existingHole] }, [abuttingStack]),
    )

    expect(piece.holes).toHaveLength(1)
    expect(sortedCorners(piece.holes[0] ?? [])).toEqual([
      { x: 2495, y: 1695 },
      { x: 2495, y: 2305 },
      { x: 3715, y: 1695 },
      { x: 3715, y: 2305 },
    ])
  })

  it('drops the reflex corner of an L region when a footprint corner lands exactly on it', () => {
    const fillsTheLowerLegToTheCorner = rectangle({ x: 1000, y: 2000 }, 1000, 2000)

    const piece = onlyRegion(subtractFootprints(lShape, [fillsTheLowerLegToTheCorner]))

    expect(sortedCorners(piece.outline)).toEqual(
      sortedCorners([
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 2000 },
        { x: 1000, y: 2000 },
        { x: 1000, y: 4000 },
        { x: 0, y: 4000 },
      ]),
    )
  })

  it('keeps a straight-through corner of an input hole when a footprint cuts elsewhere', () => {
    const holeWithStraightCorner = [
      { x: 1000, y: 1000 },
      { x: 1500, y: 1000 },
      { x: 2000, y: 1000 },
      { x: 2000, y: 1500 },
      { x: 1000, y: 1500 },
    ].reverse()
    const notchInSouthEdge = rectangle({ x: 2695, y: 3695 }, STACK_SIZE_MM, STACK_SIZE_MM)

    const piece = onlyRegion(
      subtractFootprints({ outline: room.outline, holes: [holeWithStraightCorner] }, [
        notchInSouthEdge,
      ]),
    )

    expect(piece.holes).toHaveLength(1)
    expect(sortedCorners(piece.holes[0] ?? [])).toEqual(sortedCorners(holeWithStraightCorner))
  })

  it('merges stacks whose sides differ by less than the length tolerance into four corners', () => {
    const stacks = [
      rectangle({ x: 2495, y: 1695 }, STACK_SIZE_MM, STACK_SIZE_MM),
      rectangle({ x: 2795, y: 1695 + SHORT_OF_FACE_MM }, STACK_SIZE_MM, STACK_SIZE_MM),
    ]

    const piece = onlyRegion(subtractFootprints(room, stacks))

    expect(piece.holes).toHaveLength(1)
    const corners = sortedCorners(piece.holes[0] ?? [])
    expect(corners).toHaveLength(4)
    corners.forEach((corner, index) => {
      const expected = [
        { x: 2495, y: 1695 },
        { x: 2495, y: 2305 },
        { x: 3405, y: 1695 },
        { x: 3405, y: 2305 },
      ][index] as Point
      expect(Math.hypot(corner.x - expected.x, corner.y - expected.y)).toBeLessThanOrEqual(
        LENGTH_TOLERANCE_MM,
      )
    })
  })
})
