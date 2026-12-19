import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { regionsArea, subtractFootprints, type PlanRegion } from './region-difference'
import { LENGTH_TOLERANCE_MM } from './tolerance'

const FACE_MIN_MM = 57
const FACE_MAX_X_MM = 5943
const FACE_MAX_Y_MM = 3943
const FACE_AREA_MM2 = (FACE_MAX_X_MM - FACE_MIN_MM) * (FACE_MAX_Y_MM - FACE_MIN_MM)
const STACK_SIZE_MM = 610
const HALF_STACK_MM = STACK_SIZE_MM / 2
const STACK_AREA_MM2 = STACK_SIZE_MM ** 2
const SHORT_OF_FACE_MM = 0.0005
const SHORT_OF_BOTH_FACES_MM = 0.0008
const JUST_BEYOND_TOLERANCE_MM = 0.0015
const AREA_TOLERANCE_MM2 = 1e-2
const SOUTH_FLUSH_CENTER_Y_MM = FACE_MAX_Y_MM - HALF_STACK_MM
const MID_WALL_CORNERS = 8
const CORNER_CORNERS = 6

function faceOutline(): Point[] {
  return [
    { x: FACE_MIN_MM, y: FACE_MIN_MM },
    { x: FACE_MAX_X_MM, y: FACE_MIN_MM },
    { x: FACE_MAX_X_MM, y: FACE_MAX_Y_MM },
    { x: FACE_MIN_MM, y: FACE_MAX_Y_MM },
  ]
}

const faceRoom: PlanRegion = { outline: faceOutline(), holes: [] }

function squareAround(center: Point, size: number): Point[] {
  const half = size / 2
  return [
    { x: center.x - half, y: center.y - half },
    { x: center.x + half, y: center.y - half },
    { x: center.x + half, y: center.y + half },
    { x: center.x - half, y: center.y + half },
  ]
}

/** Turns the points about the origin, then moves them by an amount that is not a round number. */
function turned(points: readonly Point[], radians: number): Point[] {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return points.map(({ x, y }) => ({
    x: x * cos - y * sin + 0.1234567,
    y: x * sin + y * cos + 0.7654321,
  }))
}

function onlyRegion(regions: readonly PlanRegion[]): PlanRegion {
  const [region] = regions
  if (regions.length !== 1 || region === undefined) {
    throw new Error(`expected exactly one region, got ${regions.length}`)
  }
  return region
}

function expectNoDuplicateCorners(ring: readonly Point[]): void {
  ring.forEach((corner, index) => {
    ring.slice(index + 1).forEach((other) => {
      expect(Math.hypot(corner.x - other.x, corner.y - other.y)).toBeGreaterThan(
        LENGTH_TOLERANCE_MM,
      )
    })
  })
}

function rectangle(min: Point, width: number, height: number): Point[] {
  const { x: minX, y: minY } = min
  return [
    { x: minX, y: minY },
    { x: minX + width, y: minY },
    { x: minX + width, y: minY + height },
    { x: minX, y: minY + height },
  ]
}

function expectAreaWithinTolerance(regions: readonly PlanRegion[], expected: number): void {
  expect(Math.abs(regionsArea(regions) - expected)).toBeLessThan(AREA_TOLERANCE_MM2)
}

function expectCleanNotch(result: readonly PlanRegion[], corners: number): void {
  const piece = onlyRegion(result)
  expect(piece.holes).toHaveLength(0)
  expect(piece.outline).toHaveLength(corners)
  expectAreaWithinTolerance(result, FACE_AREA_MM2 - STACK_AREA_MM2)
  expectNoDuplicateCorners(piece.outline)
}

describe('subtractFootprints for a stack that stops just short of a room face', () => {
  it.each([3000, 2000])(
    'cuts the same notch as a flush stack when the stack centered at x=%i stops 0.0005 mm inside the face',
    (centerX) => {
      const stack = squareAround(
        { x: centerX, y: SOUTH_FLUSH_CENTER_Y_MM - SHORT_OF_FACE_MM },
        STACK_SIZE_MM,
      )

      expectCleanNotch(subtractFootprints(faceRoom, [stack]), MID_WALL_CORNERS)
    },
  )

  it('cuts the notch when a collinear wall corner lies in the middle of the flush run', () => {
    const teeRoom: PlanRegion = {
      outline: [
        { x: FACE_MIN_MM, y: FACE_MIN_MM },
        { x: FACE_MAX_X_MM, y: FACE_MIN_MM },
        { x: FACE_MAX_X_MM, y: FACE_MAX_Y_MM },
        { x: 3000, y: FACE_MAX_Y_MM },
        { x: FACE_MIN_MM, y: FACE_MAX_Y_MM },
      ],
      holes: [],
    }
    const stack = squareAround(
      { x: 3000, y: SOUTH_FLUSH_CENTER_Y_MM - SHORT_OF_FACE_MM },
      STACK_SIZE_MM,
    )

    expectCleanNotch(subtractFootprints(teeRoom, [stack]), MID_WALL_CORNERS)
  })
})

describe('subtractFootprints for a room turned off the axes', () => {
  it.each([Math.PI / 6, (2 * Math.PI) / 17])(
    'cuts a clean notch for a mid-wall stack built flush to a face turned %f radians',
    (radians) => {
      const stack = squareAround({ x: 3000, y: SOUTH_FLUSH_CENTER_Y_MM }, STACK_SIZE_MM)

      const result = subtractFootprints({ outline: turned(faceOutline(), radians), holes: [] }, [
        turned(stack, radians),
      ])

      expectCleanNotch(result, MID_WALL_CORNERS)
    },
  )

  it.each([Math.PI / 6, (2 * Math.PI) / 17, (3 * Math.PI) / 17, (11 * Math.PI) / 17])(
    'cuts a clean six-corner piece for a corner stack built flush to two faces turned %f radians',
    (radians) => {
      const stack = squareAround(
        { x: FACE_MIN_MM + HALF_STACK_MM, y: FACE_MIN_MM + HALF_STACK_MM },
        STACK_SIZE_MM,
      )

      const result = subtractFootprints({ outline: turned(faceOutline(), radians), holes: [] }, [
        turned(stack, radians),
      ])

      expectCleanNotch(result, CORNER_CORNERS)
    },
  )
})

describe('subtractFootprints for footprints that bound no usable area', () => {
  it('leaves the region whole when a hairline footprint inside it bounds no usable area', () => {
    const hairline = [
      { x: 2000, y: 2000 },
      { x: 2000 + STACK_SIZE_MM, y: 2000 },
      { x: 2000 + STACK_SIZE_MM, y: 2000.002 },
      { x: 2000, y: 2000.002 },
    ]

    const result = subtractFootprints(faceRoom, [hairline])

    expect(onlyRegion(result).holes).toHaveLength(0)
    expectAreaWithinTolerance(result, FACE_AREA_MM2)
  })

  it('leaves the region whole for a footprint of no area that runs along a wall past a corner', () => {
    const square: PlanRegion = {
      outline: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ],
      holes: [],
    }
    const flat = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 200, y: 0 },
    ]

    const result = subtractFootprints(square, [flat])

    expect(onlyRegion(result).outline).toHaveLength(4)
    expect(regionsArea(result)).toBeCloseTo(100 * 100, 6)
  })
})

describe('subtractFootprints for a footprint corner that touches a wall from inside', () => {
  it('cuts one seven-corner notch when a diamond is centered on the wall', () => {
    const diamondRadiusMm = 300
    const centerX = 3000
    const diamond = [
      { x: centerX, y: FACE_MIN_MM - diamondRadiusMm },
      { x: centerX + diamondRadiusMm, y: FACE_MIN_MM },
      { x: centerX, y: FACE_MIN_MM + diamondRadiusMm },
      { x: centerX - diamondRadiusMm, y: FACE_MIN_MM },
    ]

    const result = subtractFootprints(faceRoom, [diamond])

    const piece = onlyRegion(result)
    expect(piece.outline).toHaveLength(7)
    expectAreaWithinTolerance(result, FACE_AREA_MM2 - diamondRadiusMm ** 2)
    expectNoDuplicateCorners(piece.outline)
  })
})

describe('subtractFootprints for a stack that spans a room from wall to wall', () => {
  const corridorLengthMm = 4000
  const corridor: Point[] = rectangle({ x: 0, y: 0 }, corridorLengthMm, STACK_SIZE_MM)
  const stackX = 1000

  it.each([0, Math.PI / 6, (2 * Math.PI) / 17])(
    'splits the room into two pieces with no neck when the stack stops 0.0008 mm short of both faces, turned %f radians',
    (radians) => {
      const stack = rectangle(
        { x: stackX, y: SHORT_OF_BOTH_FACES_MM },
        STACK_SIZE_MM,
        STACK_SIZE_MM - 2 * SHORT_OF_BOTH_FACES_MM,
      )

      const result = subtractFootprints({ outline: turned(corridor, radians), holes: [] }, [
        turned(stack, radians),
      ])

      expect(result).toHaveLength(2)
      result.forEach((piece) => {
        expect(piece.holes).toHaveLength(0)
        expect(piece.outline).toHaveLength(4)
      })
      expectAreaWithinTolerance(result, (corridorLengthMm - STACK_SIZE_MM) * STACK_SIZE_MM)
    },
  )
})

describe('subtractFootprints for a corner stack a hair off one wall face', () => {
  it.each([0.0011, JUST_BEYOND_TOLERANCE_MM])(
    'keeps the whole cut for a stack flush to the north face and %f mm off the west face',
    (offsetMm) => {
      const stack = rectangle(
        { x: FACE_MIN_MM + offsetMm, y: FACE_MIN_MM },
        STACK_SIZE_MM,
        STACK_SIZE_MM,
      )

      const result = subtractFootprints(faceRoom, [stack])

      expect(onlyRegion(result).holes).toHaveLength(0)
      expectAreaWithinTolerance(result, FACE_AREA_MM2 - STACK_AREA_MM2)
    },
  )

  it.each([0, Math.PI / 6])(
    'keeps the whole cut for a stack 0.0015 mm off the west face, turned %f radians',
    (radians) => {
      const stack = rectangle(
        { x: FACE_MIN_MM + JUST_BEYOND_TOLERANCE_MM, y: FACE_MIN_MM },
        STACK_SIZE_MM,
        STACK_SIZE_MM,
      )

      const result = subtractFootprints({ outline: turned(faceOutline(), radians), holes: [] }, [
        turned(stack, radians),
      ])

      expect(onlyRegion(result).holes).toHaveLength(0)
      expectAreaWithinTolerance(result, FACE_AREA_MM2 - STACK_AREA_MM2)
    },
  )
})

describe('subtractFootprints keeps the stack area when welding a stack to faces', () => {
  it('cuts the full stack area for a corner stack 0.0005 mm short of the west face and 0.0003 mm short of the north face', () => {
    const stack = rectangle(
      { x: FACE_MIN_MM + 0.0005, y: FACE_MIN_MM + 0.0003 },
      STACK_SIZE_MM,
      STACK_SIZE_MM,
    )

    expectAreaWithinTolerance(subtractFootprints(faceRoom, [stack]), FACE_AREA_MM2 - STACK_AREA_MM2)
  })

  it('cuts the full stack area for a mid-wall stack 0.0005 mm short of the north face', () => {
    const stack = rectangle(
      { x: 3000 - HALF_STACK_MM, y: FACE_MIN_MM + SHORT_OF_FACE_MM },
      STACK_SIZE_MM,
      STACK_SIZE_MM,
    )

    expectAreaWithinTolerance(subtractFootprints(faceRoom, [stack]), FACE_AREA_MM2 - STACK_AREA_MM2)
  })
})

describe('subtractFootprints for a stack just outside the east face', () => {
  it.each([0.626, 0.939])(
    'leaves the room area unchanged for a stack just outside the east face, turned %f radians',
    (radians) => {
      const stack = rectangle(
        { x: FACE_MAX_X_MM - 0.0009, y: FACE_MIN_MM - 0.0025 },
        STACK_SIZE_MM,
        STACK_SIZE_MM,
      )

      const result = subtractFootprints({ outline: turned(faceOutline(), radians), holes: [] }, [
        turned(stack, radians),
      ])

      const piece = onlyRegion(result)
      expectAreaWithinTolerance(result, FACE_AREA_MM2)
      expectNoDuplicateCorners(piece.outline)
    },
  )
})
