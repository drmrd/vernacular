import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { polygonArea } from './polygon'
import { regionsArea, subtractFootprints, type PlanRegion } from './region-difference'

const AREA_TOLERANCE_MM2 = 1

interface Box {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

function box({ minX, minY, maxX, maxY }: Box): Point[] {
  return [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ]
}

/** Turns the points about the origin by `radians`, then moves them by `offset`. */
function turned(
  points: readonly Point[],
  radians: number,
  offset: Point = { x: 0, y: 0 },
): Point[] {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return points.map(({ x, y }) => ({
    x: x * cos - y * sin + offset.x,
    y: x * sin + y * cos + offset.y,
  }))
}

describe('subtractFootprints for a footprint that overlaps the region by less than the tolerance', () => {
  const ROOM_AREA_MM2 = 6000 * 4000

  it('keeps the region whole when the cut along its edge cannot close', () => {
    const quarterTurn = Math.PI / 4
    const room: PlanRegion = {
      outline: turned(box({ minX: 0, minY: 0, maxX: 6000, maxY: 4000 }), quarterTurn),
      holes: [],
    }
    const footprint = turned(
      box({ minX: 5400, minY: -800, maxX: 6000.001, maxY: 0.001 }),
      quarterTurn,
    )

    const result = subtractFootprints(room, [footprint])

    expect(Math.abs(regionsArea(result) - ROOM_AREA_MM2)).toBeLessThan(AREA_TOLERANCE_MM2)
    expect(result).toHaveLength(1)
    expect(result[0]?.holes).toHaveLength(0)
  })

  it('keeps a hole of the region whole beside an outline whose cut cannot close', () => {
    const quarterTurn = Math.PI / 4
    const hole = box({ minX: 2000, minY: 1500, maxX: 3000, maxY: 2500 })
    const room: PlanRegion = {
      outline: turned(box({ minX: 0, minY: 0, maxX: 6000, maxY: 4000 }), quarterTurn),
      holes: [turned(hole, quarterTurn)],
    }
    const footprint = turned(
      box({ minX: 5400, minY: -800, maxX: 6000.001, maxY: 0.001 }),
      quarterTurn,
    )

    const result = subtractFootprints(room, [footprint])

    const expectedArea = ROOM_AREA_MM2 - polygonArea(hole)
    expect(Math.abs(regionsArea(result) - expectedArea)).toBeLessThan(AREA_TOLERANCE_MM2)
    expect(result).toHaveLength(1)
    expect(result[0]?.holes).toHaveLength(1)
  })
})

describe('subtractFootprints for footprints that leave straight points on the outline', () => {
  it('drops the point where two footprints meet but keeps a point the caller drew', () => {
    const drawn: Point = { x: 1000, y: 0 }
    const room: PlanRegion = {
      outline: [{ x: 0, y: 0 }, drawn, { x: 6000, y: 0 }, { x: 6000, y: 4000 }, { x: 0, y: 4000 }],
      holes: [],
    }
    const footprints = [
      box({ minX: 4000, minY: 3200, maxX: 5000, maxY: 4000 }),
      box({ minX: 5000, minY: 3200, maxX: 6000, maxY: 4000 }),
    ]

    const result = subtractFootprints(room, footprints)

    expect(result).toHaveLength(1)
    expect(result[0]?.outline).toContainEqual(drawn)
    expect(result[0]?.outline).not.toContainEqual({ x: 5000, y: 3200 })
    expect(result[0]?.outline).toHaveLength(7)
  })

  const ROOM: PlanRegion = {
    outline: box({ minX: 0, minY: 0, maxX: 6000, maxY: 4000 }),
    holes: [],
  }

  it('drops the point where two footprints meet at the end of the outline', () => {
    const footprints = [
      box({ minX: 0, minY: 0, maxX: 800, maxY: 1000 }),
      box({ minX: 0, minY: 1000, maxX: 800, maxY: 2000 }),
    ]

    const result = subtractFootprints(ROOM, footprints)

    expect(result).toHaveLength(1)
    expect(result[0]?.outline).not.toContainEqual({ x: 800, y: 1000 })
    expect(result[0]?.outline).toHaveLength(6)
  })

  it('keeps the last corner of the outline when it is a true corner', () => {
    const footprints = [
      box({ minX: 0, minY: 2000, maxX: 800, maxY: 3000 }),
      box({ minX: 0, minY: 3000, maxX: 800, maxY: 4000 }),
    ]

    const result = subtractFootprints(ROOM, footprints)

    expect(result).toHaveLength(1)
    expect(result[0]?.outline).toContainEqual({ x: 0, y: 2000 })
    expect(result[0]?.outline).toHaveLength(6)
  })
})

describe('subtractFootprints for a footprint beside the corner of a hole within the tolerance', () => {
  const ROOM = box({ minX: 0, minY: 0, maxX: 5000, maxY: 4000 })
  const HOLE = box({ minX: 2000, minY: 1500, maxX: 3000, maxY: 2500 })
  const FOOTPRINT = box({ minX: 1351.999, minY: 1499.999, maxX: 1999.999, maxY: 2375.999 })
  const RADIANS = 4.39767377221589
  const OFFSET: Point = { x: 86.37692518532276, y: 53.916013590060174 }

  it('keeps the hole square-cornered instead of cutting a triangle out of it', () => {
    const room: PlanRegion = {
      outline: turned(ROOM, RADIANS, OFFSET),
      holes: [turned(HOLE, RADIANS, OFFSET)],
    }

    const result = subtractFootprints(room, [turned(FOOTPRINT, RADIANS, OFFSET)])

    const expectedArea = polygonArea(ROOM) - polygonArea(HOLE) - polygonArea(FOOTPRINT)
    expect(Math.abs(regionsArea(result) - expectedArea)).toBeLessThan(AREA_TOLERANCE_MM2)
    expect(result).toHaveLength(1)
    expect(result[0]?.holes[0]?.length).toBeGreaterThanOrEqual(4)
  })
})
