import { expect } from 'vitest'
import type { Bay } from '../model/bay'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Point, Project, Wall } from '../model/types'
import { sampleBay } from './bay-test-support'

export const HOUSE_FLOOR_ID = 'ground'
export const UPPER_FLOOR_ID = 'upper'
/** The elevation of the upper floor of a house of two stories. */
export const STOREY_MM = 3000
/** The ceiling height of each story of the house, so the height of its wall tops. */
export const HOUSE_CEILING_HEIGHT_MM = 2700
export const HOUSE_WALL_THICKNESS_MM = 150
const EAST_MM = 8000
const NORTH_MM = 6000
/** 7850 by 5850: the house less half a wall on each side. */
export const HOUSE_CLEAR_AREA_MM2 = 45_922_500
/** The floor inside the facets of the sample bay: 600 deep, 2337.868 wide, and 1137.868 in front. */
export const SAMPLE_BAY_GAIN_MM2 = 1_042_721

const HALF_WALL_MM = 75
/** Where the west side of the sample bay meets the centerline of the south wall, and its depth. */
const BAY_WEST_MM = 2800
const BAY_DEPTH_MM = 600

/**
 * The corners of the sample bay on the south wall, worked out by hand. Its west side runs along
 * x + y = 2800 at the centerline. A face line lies half a wall, 75 mm, beside it, so the faces run
 * along x + y = 2800 + 75√2 inside and x + y = 2800 - 75√2 outside. The south wall has its inner
 * face at y = 75 and its outer face at y = -75, and the front lies 600 mm south of each. The east
 * side mirrors the west side about the middle of the wall, x = 4000. `faceMm` is 75 for the inner
 * faces, -75 for the outer faces, and 0 for the centerlines.
 */
function bayCorners(faceMm: number): Point[] {
  const sideSum = BAY_WEST_MM + faceMm * Math.SQRT2
  const frontY = faceMm - BAY_DEPTH_MM
  const atWall = { x: sideSum - faceMm, y: faceMm }
  const atFront = { x: sideSum - frontY, y: frontY }
  return [
    atWall,
    atFront,
    { x: EAST_MM - atFront.x, y: frontY },
    { x: EAST_MM - atWall.x, y: faceMm },
  ]
}

/** (2800, 0), (3400, -600), (4600, -600), (5200, 0). */
export const SAMPLE_BAY_CENTER_CORNERS = bayCorners(0)
/** (2831.07, 75), (3431.07, -525), (4568.93, -525), (5168.93, 75). */
export const SAMPLE_BAY_INNER_CORNERS = bayCorners(HALF_WALL_MM)
/** (2768.93, -75), (3368.93, -675), (4631.07, -675), (5231.07, -75). */
export const SAMPLE_BAY_OUTER_CORNERS = bayCorners(-HALF_WALL_MM)

export function houseWall(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: HOUSE_WALL_THICKNESS_MM })
}

/** The four walls of an invented story 8000 by 6000 mm, counterclockwise from the south west. */
export function houseWalls(): Wall[] {
  const southWest = { x: 0, y: 0 }
  const southEast = { x: EAST_MM, y: 0 }
  const northEast = { x: EAST_MM, y: NORTH_MM }
  const northWest = { x: 0, y: NORTH_MM }
  return [
    houseWall('south', southWest, southEast),
    houseWall('east', southEast, northEast),
    houseWall('north', northEast, northWest),
    houseWall('west', northWest, southWest),
  ]
}

/** The four walls of the upper floor: the walls of the story, each id prefixed with `upper-`. */
export function upperWalls(): Wall[] {
  return houseWalls().map((wall) => ({ ...wall, id: `upper-${wall.id}` }))
}

/** The sample bay in the middle of the south wall. The walls turn left, so outside is negative. */
export function southBay(overrides: Partial<Bay> = {}): Bay {
  return sampleBay({ side: 'negative', ...overrides })
}

/** The story with these bays; with none, the floor has no `bays` field. */
export function houseFloor(bays: readonly Bay[] = [], changes: Partial<Floor> = {}): Floor {
  const floor = createFloor('Ground', {
    id: HOUSE_FLOOR_ID,
    walls: houseWalls(),
    defaultCeilingHeight: HOUSE_CEILING_HEIGHT_MM,
  })
  return { ...floor, ...(bays.length === 0 ? {} : { bays: [...bays] }), ...changes }
}

/** A story with no bay under an upper floor of the same plan, which holds these bays. */
export function houseWithUpperFloor(bays: readonly Bay[] = []): Project {
  return houseProject(
    houseFloor(),
    houseFloor(bays, { id: UPPER_FLOOR_ID, elevation: STOREY_MM, walls: upperWalls() }),
  )
}

export function houseProject(...floors: readonly Floor[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors: [...floors] }
}

const PLACE_DIGITS = 3

export function expectPoint(actual: Point | undefined, expected: Point): void {
  expect(actual?.x).toBeCloseTo(expected.x, PLACE_DIGITS)
  expect(actual?.y).toBeCloseTo(expected.y, PLACE_DIGITS)
}

/** Passes when the ring has exactly these corners in this order, whichever corner it starts at. */
export function expectRing(ring: readonly Point[], corners: readonly Point[]): void {
  const [first] = corners
  const distances = ring.map(({ x, y }) => Math.hypot(x - (first?.x ?? 0), y - (first?.y ?? 0)))
  const offset = distances.indexOf(Math.min(...distances))
  expect(ring).toHaveLength(corners.length)
  corners.forEach((corner, index) => expectPoint(ring[(offset + index) % ring.length], corner))
}
