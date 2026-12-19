import { describe, expect, it } from 'vitest'
import { polygonArea } from './polygon'
import { regionsArea, subtractFootprints, type PlanRegion } from './region-difference'
import { box, frameFootprints } from './testing/region-fixtures'

const AREA_TOLERANCE_MM2 = 1e-6

function pieceWithOutlineArea(regions: readonly PlanRegion[], area: number): PlanRegion {
  const found = regions.filter(
    (region) => Math.abs(polygonArea(region.outline) - area) < AREA_TOLERANCE_MM2,
  )
  if (found.length !== 1 || found[0] === undefined) {
    throw new Error(`expected one piece with an outline of ${area} mm2, got ${found.length}`)
  }
  return found[0]
}

function holeAreas(region: PlanRegion): number[] {
  return region.holes.map((hole) => Math.abs(polygonArea(hole))).sort((a, b) => a - b)
}

describe('subtractFootprints for footprints that close a frame around a hole of the region', () => {
  const ROOM = box({ minX: 0, minY: 0, maxX: 6000, maxY: 4000 })
  const HOLE = box({ minX: 2500, minY: 1500, maxX: 3500, maxY: 2500 })
  const FRAME = { minX: 1500, minY: 1000, maxX: 4500, maxY: 3000 }
  const FRAME_THICKNESS_MM = 300
  const ROOM_AREA_MM2 = 6000 * 4000
  const FRAME_OUTER_AREA_MM2 = 3000 * 2000
  const ISLAND_AREA_MM2 = 2400 * 1400
  const HOLE_AREA_MM2 = 1000 * 1000

  it.each([
    ['in drawn order', false],
    ['in reverse order', true],
  ])(
    'gives the hole to the island inside the frame only, with footprints %s',
    (_order, reverse) => {
      const footprints = frameFootprints(FRAME, FRAME_THICKNESS_MM)
      const room: PlanRegion = { outline: ROOM, holes: [HOLE] }

      const result = subtractFootprints(room, reverse ? footprints.reverse() : footprints)

      expect(result).toHaveLength(2)
      expect(holeAreas(pieceWithOutlineArea(result, ROOM_AREA_MM2))).toEqual([FRAME_OUTER_AREA_MM2])
      expect(holeAreas(pieceWithOutlineArea(result, ISLAND_AREA_MM2))).toEqual([HOLE_AREA_MM2])
      const expectedArea = ROOM_AREA_MM2 - (FRAME_OUTER_AREA_MM2 - ISLAND_AREA_MM2) - HOLE_AREA_MM2
      expect(Math.abs(regionsArea(result) - expectedArea)).toBeLessThan(AREA_TOLERANCE_MM2)
    },
  )
})

describe('subtractFootprints for a frame inside the island of another frame', () => {
  const ROOM = box({ minX: 0, minY: 0, maxX: 10000, maxY: 8000 })
  const OUTER_FRAME = { minX: 1000, minY: 1000, maxX: 9000, maxY: 7000 }
  const INNER_FRAME = { minX: 3000, minY: 2500, maxX: 7000, maxY: 5500 }
  const FRAME_THICKNESS_MM = 300
  const BETWEEN_FRAMES_HOLE = box({ minX: 1600, minY: 1600, maxX: 2600, maxY: 2600 })
  const CENTER_HOLE = box({ minX: 4000, minY: 3500, maxX: 5000, maxY: 4500 })
  const ROOM_AREA_MM2 = 10000 * 8000
  const OUTER_FRAME_OUTER_AREA_MM2 = 8000 * 6000
  const OUTER_ISLAND_AREA_MM2 = 7400 * 5400
  const INNER_FRAME_OUTER_AREA_MM2 = 4000 * 3000
  const INNER_ISLAND_AREA_MM2 = 3400 * 2400
  const HOLE_AREA_MM2 = 1000 * 1000

  it.each([
    ['holes and footprints in drawn order', false],
    ['holes and footprints in reverse order', true],
  ])('gives each hole to the innermost piece around it, with %s', (_order, reverse) => {
    const footprints = [
      ...frameFootprints(OUTER_FRAME, FRAME_THICKNESS_MM),
      ...frameFootprints(INNER_FRAME, FRAME_THICKNESS_MM),
    ]
    const holes = [BETWEEN_FRAMES_HOLE, CENTER_HOLE]
    const room: PlanRegion = { outline: ROOM, holes: reverse ? holes.reverse() : holes }

    const result = subtractFootprints(room, reverse ? footprints.reverse() : footprints)

    expect(result).toHaveLength(3)
    expect(holeAreas(pieceWithOutlineArea(result, ROOM_AREA_MM2))).toEqual([
      OUTER_FRAME_OUTER_AREA_MM2,
    ])
    expect(holeAreas(pieceWithOutlineArea(result, OUTER_ISLAND_AREA_MM2))).toEqual([
      HOLE_AREA_MM2,
      INNER_FRAME_OUTER_AREA_MM2,
    ])
    expect(holeAreas(pieceWithOutlineArea(result, INNER_ISLAND_AREA_MM2))).toEqual([HOLE_AREA_MM2])
    const expectedArea =
      ROOM_AREA_MM2 -
      (OUTER_FRAME_OUTER_AREA_MM2 - OUTER_ISLAND_AREA_MM2) -
      (INNER_FRAME_OUTER_AREA_MM2 - INNER_ISLAND_AREA_MM2) -
      2 * HOLE_AREA_MM2
    expect(Math.abs(regionsArea(result) - expectedArea)).toBeLessThan(AREA_TOLERANCE_MM2)
  })
})
