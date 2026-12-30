import { describe, expect, it } from 'vitest'
import { pointInPolygon, polygonArea, polygonCentroid } from '../geometry/polygon'
import { box } from '../geometry/testing/region-fixtures'
import { createWall } from '../model/factories'
import type { Wall } from '../model/types'
import { derivePlanRooms } from './floor-plan-geometry'
import { networkWallsOf } from './plan-geometry-test-support'
import {
  INNER_PAST_ALL_SIDES,
  INNER_PAST_ONE_SIDE,
  LARGE_OUTER,
  MIDDLE_INNER,
  MIDDLE_MM,
  SMALL_OUTER,
  THICK_MM,
  THIN_MM,
  TWO_INNER_ROOMS_THAT_OVERLAP,
  innerWalls,
  liesOnFloor,
  loopWalls,
  outerRoomOf,
  outerWalls,
} from './room-around-a-room-test-support'
import { holdsAnchor, roomAnchor } from './room-records'
import { deriveRooms } from './rooms'
import { deriveWallNetwork } from './wall-network'

const AREA_TOLERANCE_MM2 = 1

function outerRoomIn(walls: readonly Wall[]) {
  return outerRoomOf(deriveRooms(walls))
}

function planRoomsOf(walls: readonly Wall[]) {
  return derivePlanRooms(deriveWallNetwork(networkWallsOf(walls)))
}

function expectArea(area: number | undefined, expected: number): void {
  expect(Math.abs((area ?? Number.NaN) - expected)).toBeLessThan(AREA_TOLERANCE_MM2)
}

/** The area each ring of the room encloses, in the order of the rings. */
function ringAreas(walls: readonly Wall[]): number[] {
  return (outerRoomIn(walls).clearHoles ?? []).map((ring) => Math.abs(polygonArea(ring)))
}

describe('the area of a room around a free-standing room', () => {
  it.each([
    { thickness: THICK_MM, area: 44_880_896 },
    { thickness: THIN_MM, area: 47_720_000 },
    { thickness: MIDDLE_MM, area: 46_544_096 },
  ])('ends at the faces of inner walls of $thickness mm', ({ thickness, area }) => {
    const walls = [...outerWalls(LARGE_OUTER), ...innerWalls(MIDDLE_INNER, thickness)]

    expectArea(outerRoomIn(walls).area, area)
  })

  it('carries the outer faces of the inner room as a second ring', () => {
    const walls = [...outerWalls(LARGE_OUTER), ...innerWalls(MIDDLE_INNER, THICK_MM)]

    const areas = ringAreas(walls)

    expect(areas).toHaveLength(1)
    expectArea(areas[0], 3610 * 2610)
  })

  it('ends at the faces of an inner room that a partition divides', () => {
    const corners = [
      { x: 2500, y: 2500 },
      { x: 4000, y: 2500 },
      { x: 5500, y: 2500 },
      { x: 5500, y: 4500 },
      { x: 4000, y: 4500 },
      { x: 2500, y: 4500 },
    ]
    const walls = [
      ...outerWalls(LARGE_OUTER),
      ...loopWalls('inner', corners, THICK_MM),
      createWall(corners[1]!, corners[4]!, { id: 'partition', thickness: THICK_MM }),
    ]

    expect(outerRoomIn(walls).clearHoles).toHaveLength(2)
    expectArea(outerRoomIn(walls).area, 44_880_896)
  })

  it('takes from each room of a nest only the room directly inside it', () => {
    const walls = [
      ...loopWalls('outer', box({ minX: 0, minY: 0, maxX: 9000, maxY: 9000 }), THIN_MM),
      ...loopWalls('middle', box({ minX: 2000, minY: 2000, maxX: 7000, maxY: 7000 }), THIN_MM),
      ...loopWalls('innermost', box({ minX: 4000, minY: 4000, maxX: 5000, maxY: 5000 }), THIN_MM),
    ]

    const [outermost, middle, innermost] = [...deriveRooms(walls)].sort((a, b) => b.area - a.area)

    expectArea(outermost?.area, 52_808_000)
    expectArea(middle?.area, 22_632_000)
    expect(outermost?.clearHoles).toHaveLength(1)
    expect(middle?.clearHoles).toHaveLength(1)
    expect(innermost?.clearHoles).toBeUndefined()
  })

  it('is the floor that is left when the inner faces pass two sides of the clear outline', () => {
    const inner = { minX: 200, minY: 200, maxX: 3000, maxY: 2800 }
    const walls = [...outerWalls(SMALL_OUTER), ...innerWalls(inner, THICK_MM)]

    expectArea(outerRoomIn(walls).area, 9_087_092)
  })
})

describe.each([
  { name: 'an inner room that passes one side', building: INNER_PAST_ONE_SIDE },
  { name: 'two inner rooms that overlap', building: TWO_INNER_ROOMS_THAT_OVERLAP },
])('a room around $name', ({ building }) => {
  it('has the area of its floor outside every ring', () => {
    expectArea(outerRoomIn(building.walls).area, building.floorAreaMm2)
  })

  it('anchors its record on the floor, in no ring', () => {
    const outer = outerRoomOf(planRoomsOf(building.walls))

    const anchor = roomAnchor(outer)

    expect(outer.clearHoles).toHaveLength(building.innerFaces.length)
    expect(liesOnFloor(anchor!, outer.clearPolygon, building.innerFaces)).toBe(true)
  })
})

describe('the rings of a room around two rooms', () => {
  it('stand in the order of its holes', () => {
    const outer = outerRoomIn(TWO_INNER_ROOMS_THAT_OVERLAP.walls)

    const enclosed = (outer.holes ?? []).map((hole, index) =>
      pointInPolygon(polygonCentroid(hole), outer.clearHoles?.[index] ?? []),
    )

    expect(enclosed).toEqual([true, true])
  })
})

describe('a room around an inner room whose faces hold its whole outline', () => {
  it('has no area', () => {
    expect(outerRoomIn(INNER_PAST_ALL_SIDES.walls).area).toBe(0)
  })

  it('has no anchor for a record', () => {
    expect(roomAnchor(outerRoomOf(planRoomsOf(INNER_PAST_ALL_SIDES.walls)))).toBeUndefined()
  })
})

describe('whether a room around another room holds the anchor of a record', () => {
  const outer = outerRoomOf(
    planRoomsOf([...outerWalls(LARGE_OUTER), ...innerWalls(MIDDLE_INNER, THICK_MM)]),
  )

  it.each([
    { place: 'on the outer half of an inner wall', anchor: { x: 2300, y: 3500 }, held: false },
    { place: 'on the floor left of the inner room', anchor: { x: 1000, y: 3500 }, held: true },
  ])('answers $held for an anchor $place', ({ anchor, held }) => {
    expect(holdsAnchor(outer, { id: 'around', floorId: 'g', boundary: [], anchor })).toBe(held)
  })
})
