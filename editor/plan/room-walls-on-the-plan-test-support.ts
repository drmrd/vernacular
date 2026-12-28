import { roomSurfaceRef, type Floor, type Point, type Project, type SurfaceRef } from '../../core'
import {
  SAMPLE_BAY_CENTER_CORNERS,
  houseFloor,
  houseWall,
  houseWalls,
} from '../../core/bay/bay-house-test-support'
import { roomNodeAt } from '../../core/commands/testing/room-finish-fixtures'
import { HALF_WALL_MM, MID } from './cladding-on-the-plan-test-support'
import { DEFAULT_PLAN_SCALE } from './viewport'

// The house is this wide and this deep, with a partition halfway along it.
const EAST_MM = 8000
const NORTH_MM = 6000
const PARTITION_MM = EAST_MM / 2
const WEST_MIDDLE_MM = PARTITION_MM / 2
const EAST_MIDDLE_MM = PARTITION_MM + WEST_MIDDLE_MM
const DEEP_MIDDLE_MM = NORTH_MM / 2

export const WEST_POINT: Point = { x: WEST_MIDDLE_MM, y: DEEP_MIDDLE_MM }
export const EAST_POINT: Point = { x: EAST_MIDDLE_MM, y: DEEP_MIDDLE_MM }

export function partitionedFloor(changes: Partial<Floor> = {}): Floor {
  const [south, north] = [0, NORTH_MM].map((y) => ({ x: PARTITION_MM, y }))
  const partition = houseWall('partition', south!, north!)
  return houseFloor([], { walls: [...houseWalls(), partition], ...changes })
}

/** The walls of the room at the point, as the room is named now. */
export const wallsOfRoomAt = (project: Project, point: Point): SurfaceRef =>
  roomSurfaceRef('room-walls', roomNodeAt(project, point, 'ground'))

/** Places the same distance off the face of each stretch of wall toward a room. */
function besideEachStretch(off: number) {
  return {
    westSouth: { x: WEST_MIDDLE_MM, y: off },
    westNorth: { x: WEST_MIDDLE_MM, y: NORTH_MM - off },
    westWest: { x: off, y: DEEP_MIDDLE_MM },
    westPartition: { x: PARTITION_MM - off, y: DEEP_MIDDLE_MM },
    eastSouth: { x: EAST_MIDDLE_MM, y: off },
    eastNorth: { x: EAST_MIDDLE_MM, y: NORTH_MM - off },
    eastEast: { x: EAST_MM - off, y: DEEP_MIDDLE_MM },
    eastPartition: { x: PARTITION_MM + off, y: DEEP_MIDDLE_MM },
  }
}

export const STRIPS = besideEachStretch(MID)
export const STRIP_NAMES = Object.keys(STRIPS)
export const WEST_STRETCHES = STRIP_NAMES.filter((name) => name.startsWith('west'))

// An active mark lies from 4.25 to 6.25 px off its face.
const MARK_MIDDLE_PX = 5.25
const MARK_OFF_MM = MARK_MIDDLE_PX / DEFAULT_PLAN_SCALE
export const MARKS = besideEachStretch(HALF_WALL_MM + MARK_OFF_MM)

/** Places the same distance outside the house, one off each of its sides. */
function outsideEachSide(off: number) {
  return {
    outsideSouth: { x: WEST_MIDDLE_MM, y: -off },
    outsideNorth: { x: EAST_MIDDLE_MM, y: NORTH_MM + off },
    outsideWest: { x: -off, y: DEEP_MIDDLE_MM },
    outsideEast: { x: EAST_MM + off, y: DEEP_MIDDLE_MM },
  }
}

export const OUTSIDE_MARKS = outsideEachSide(HALF_WALL_MM + MARK_OFF_MM)
export const OUTSIDE = outsideEachSide(MID)

/** A place `off` to the room side of the middle of each facet of the sample bay. */
export function besideEachFacet(off: number): Record<string, Point> {
  const places = ['westFacet', 'frontFacet', 'eastFacet'].map((name, index) => {
    const from = SAMPLE_BAY_CENTER_CORNERS[index]!
    const to = SAMPLE_BAY_CENTER_CORNERS[index + 1]!
    const perLength = off / Math.hypot(to.x - from.x, to.y - from.y)
    const x = (from.x + to.x) / 2 - (to.y - from.y) * perLength
    const y = (from.y + to.y) / 2 + (to.x - from.x) * perLength
    return [name, { x, y }] as const
  })
  return Object.fromEntries(places)
}

/** The finishes of the named stretches, and none on the rest. */
export const onStretches = (finishes: Record<string, string>): Record<string, string[]> =>
  Object.fromEntries(STRIP_NAMES.map((name) => [name, name in finishes ? [finishes[name]!] : []]))

export const onWestRoom = (name: string) =>
  Object.fromEntries(WEST_STRETCHES.map((stretch) => [stretch, name]))

export const onEastRoom = (name: string) =>
  Object.fromEntries(
    STRIP_NAMES.filter((stretch) => stretch.startsWith('east')).map((stretch) => [stretch, name]),
  )
