import { describe, expect, it } from 'vitest'
import {
  HOUSE_CLEAR_AREA_MM2,
  HOUSE_FLOOR_ID,
  SAMPLE_BAY_CENTER_CORNERS,
  SAMPLE_BAY_INNER_CORNERS,
  SAMPLE_BAY_OUTER_CORNERS,
  expectPoint,
  expectRing,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import type { Floor, Point } from '../model/types'
import { floorStoryCover } from '../roof/floor-story-cover'
import { createPlanGeometryDeriver, deriveFloorPlanGeometry } from './floor-plan-geometry'

/** One square millimeter in a room of 46 square meters. */
const AREA_DIGITS = 0
const ROOT_2 = Math.SQRT2
const ROOT_3 = Math.sqrt(3)

function trapezoid(atWallMm: number, atFrontMm: number, deepMm: number): number {
  return ((atWallMm + atFrontMm) / 2) * deepMm
}

/** The corners of the house at this distance outside its centerlines, the south side left out. */
function farCorners(outsideMm: number): Point[] {
  return [
    { x: 8000 + outsideMm, y: -outsideMm },
    { x: 8000 + outsideMm, y: 6000 + outsideMm },
    { x: -outsideMm, y: 6000 + outsideMm },
    { x: -outsideMm, y: -outsideMm },
  ]
}

function onlyRoomOf(floor: Floor) {
  const { rooms } = deriveFloorPlanGeometry(floor)
  const [room] = rooms
  if (room === undefined || rooms.length !== 1) {
    throw new Error(`expected one room, got ${rooms.length}`)
  }
  return room
}

describe('the room behind the sample bay', () => {
  it('reaches into the bay with its centerline, its clear, and its outer outline', () => {
    const room = onlyRoomOf(houseFloor([southBay()]))

    expectRing(room.polygon, [...SAMPLE_BAY_CENTER_CORNERS, ...farCorners(0)])
    expectRing(room.clearPolygon, [...SAMPLE_BAY_INNER_CORNERS, ...farCorners(-75)])
    expectRing(room.outerPolygon, [...SAMPLE_BAY_OUTER_CORNERS, ...farCorners(75)])
  })

  it('follows the bay when it moves along its wall', () => {
    const { polygon } = onlyRoomOf(houseFloor([southBay({ position: 3000 })]))

    const moved = SAMPLE_BAY_CENTER_CORNERS.map(({ x, y }) => ({ x: x - 1000, y }))
    expectRing(polygon, [...moved, ...farCorners(0)])
  })
})

/**
 * What each bay adds lies between the inner face of the south wall, y = 75, and the inner face of
 * the front of the bay. A side at angle a moves in by 75 / sin(a) along the wall to reach its inner
 * face, and back out by 75 / tan(a) from the centerline of the wall up to its inner face.
 */
describe('the clear area of the room behind a bay', () => {
  // At 45 degrees a side takes 75√2 - 75 from the width at the wall and 600 more at the front.
  const sideAtWall = 75 * ROOT_2 - 75
  // At 60 degrees it takes 150/√3 - 75/√3 = 25√3 at the wall and 600/√3 = 200√3 more at the front.
  const steepSideAtWall = 25 * ROOT_3

  it.each<[string, Bay, number]>([
    [
      'the sample bay',
      southBay(),
      trapezoid(2400 - 2 * sideAtWall, 1200 - 2 * sideAtWall, 600), // 1 042 721
    ],
    [
      'a bay 900 deep',
      southBay({ depth: 900 }),
      trapezoid(2400 - 2 * sideAtWall, 600 - 2 * sideAtWall, 900), // 1 294 081
    ],
    [
      'a bay with an end side at 60 degrees',
      southBay({ endSideAngle: 60 }),
      trapezoid(
        2400 - sideAtWall - steepSideAtWall,
        2400 - sideAtWall - 600 - steepSideAtWall - 200 * ROOT_3,
        600,
      ), // 1 111 457
    ],
    ['a box bay', sampleBoxBay({ side: 'negative' }), 1650 * 450],
    [
      // Its walls are 100 thick, so its sides take 50√2 - 75 at the wall and its front stands at
      // y = -550, which is 625 from the inner face of the south wall.
      'a bay with thinner walls of its own',
      southBay({ wallThickness: 100 }),
      trapezoid(2400 - 2 * (50 * ROOT_2 - 75), 2400 - 2 * (50 * ROOT_2 - 75 + 625), 625),
    ],
  ])('grows by the floor inside the facets for %s', (_, bay, gained) => {
    expect(onlyRoomOf(houseFloor([bay])).area).toBeCloseTo(
      HOUSE_CLEAR_AREA_MM2 + gained,
      AREA_DIGITS,
    )
  })

  it('stays as it was for a bay that does not fit on its wall', () => {
    expect(onlyRoomOf(houseFloor([southBay({ width: 7800 })])).area).toBeCloseTo(
      HOUSE_CLEAR_AREA_MM2,
      AREA_DIGITS,
    )
  })
})

describe('a bay that stands in the room on the other side of its wall', () => {
  it('takes its outer trapezoid from that room and gives the room behind it its floor', () => {
    const terrace = [
      houseWall('terrace-west', { x: 0, y: 0 }, { x: 0, y: -4000 }),
      houseWall('terrace-south', { x: 0, y: -4000 }, { x: 8000, y: -4000 }),
      houseWall('terrace-east', { x: 8000, y: -4000 }, { x: 8000, y: 0 }),
    ]

    const { rooms } = deriveFloorPlanGeometry(
      houseFloor([southBay()], { walls: [...houseWalls(), ...terrace] }),
    )

    const [smaller, larger] = rooms.map(({ area }) => area).sort((a, b) => a - b)
    const outerSideAtWall = 75 - 75 * ROOT_2
    const taken = trapezoid(2400 - 2 * outerSideAtWall, 1200 - 2 * outerSideAtWall, 600)
    const innerSideAtWall = 75 * ROOT_2 - 75
    const given = trapezoid(2400 - 2 * innerSideAtWall, 1200 - 2 * innerSideAtWall, 600)
    expect(rooms).toHaveLength(2)
    expect(smaller).toBeCloseTo(7850 * 3850 - taken, AREA_DIGITS)
    expect(larger).toBeCloseTo(HOUSE_CLEAR_AREA_MM2 + given, AREA_DIGITS)
  })
})

describe('the joints of a bay with its wall', () => {
  const JOINT_REACH_MM = 200

  function cornersNear(floor: Floor, wallId: string, joint: Point): Point[] {
    const { network } = deriveFloorPlanGeometry(floor)
    return network.footprints
      .filter((_, index) => network.edges[index]?.wallId === wallId)
      .flatMap(({ aPlus, aMinus, bPlus, bMinus }) => [aPlus, aMinus, bPlus, bMinus])
      .filter(({ x, y }) => Math.hypot(x - joint.x, y - joint.y) < JOINT_REACH_MM)
      .sort((a, b) => b.y - a.y)
  }

  it.each([
    ['south', 'bay:bay-1:facet:0', 0],
    ['south', 'bay:bay-1:facet:2', 3],
    ['bay:bay-1:facet:0', 'bay:bay-1:facet:1', 1],
    ['bay:bay-1:facet:1', 'bay:bay-1:facet:2', 2],
  ])('miter %s and %s at one inner and one outer corner', (first, second, corner) => {
    const floor = houseFloor([southBay()])
    const joint = SAMPLE_BAY_CENTER_CORNERS[corner]!

    for (const wallId of [first, second]) {
      const corners = cornersNear(floor, wallId, joint)
      expect(corners).toHaveLength(2)
      expectPoint(corners[0], SAMPLE_BAY_INNER_CORNERS[corner]!)
      expectPoint(corners[1], SAMPLE_BAY_OUTER_CORNERS[corner]!)
    }
  })

  it('leave no core to fill, because two walls meet at each', () => {
    expect(deriveFloorPlanGeometry(houseFloor([southBay()])).network.walls).toHaveLength(7)
    expect(deriveFloorPlanGeometry(houseFloor([southBay()])).network.fills).toEqual([])
  })
})

describe('the geometry that a kept deriver gives for a floor with a bay', () => {
  const sideAtWall = 75 * ROOT_2 - 75

  it('grows the room into the bay, and is the same object for the same floor', () => {
    const derive = createPlanGeometryDeriver()
    const floor = houseFloor([southBay()])

    const geometry = derive(floor)

    expect(geometry.rooms).toHaveLength(1)
    expect(geometry.rooms[0]?.area).toBeCloseTo(
      HOUSE_CLEAR_AREA_MM2 + trapezoid(2400 - 2 * sideAtWall, 1200 - 2 * sideAtWall, 600),
      AREA_DIGITS,
    )
    expect(derive(floor)).toBe(geometry)
  })
})

describe('the roof that covers a story with a bay', () => {
  function roofCorners(floor: Floor) {
    const cover = floorStoryCover(houseProject(floor), HOUSE_FLOOR_ID)
    if ('refusal' in cover) throw new Error(`expected roofs, got ${cover.refusal}`)
    return cover.roofs.map((roof) => roof.outline.map(({ start }) => start))
  }

  it('covers the rooms inside the drawn walls, as it does with no bay', () => {
    const roofs = roofCorners(houseFloor([southBay()]))

    expect(roofs.length).toBeGreaterThan(0)
    expect(roofs).toEqual(roofCorners(houseFloor()))
  })
})
