import type { Point, Wall } from '../model/types'
import { towards } from './mixed-junction-test-support'
import { at, drawnRings, wallOf } from './partition-end-test-support'
import { inARow, onlyRoom } from './room-at-a-wall-step-test-support'
import { areaClearOf } from './wall-cover-test-support'

export const AREA_TOLERANCE_MM2 = 10
/** The wall that closes a room lies on this line unless the room says otherwise. */
const FAR_SIDE_X_MM = 3000
const WEST_DEGREES = 180
const HALF_TURN_DEGREES = 180

/** The area of the room polygon that no footprint and no fill of the drawing covers. */
export const freeFloorArea = (walls: readonly Wall[]): number =>
  areaClearOf(onlyRoom(walls).polygon, drawnRings(walls))

export interface WallAtTheOrigin {
  readonly thickness: number
  /** In degrees; a wall that says nothing leaves the origin westward. */
  readonly heading?: number
  readonly length?: number
  readonly towardTheJunction?: boolean
}

export function thickWall({
  thickness,
  heading = WEST_DEGREES,
  length,
  towardTheJunction,
}: WallAtTheOrigin): Wall {
  const ends: [Point, Point] = [at(0, 0), towards(heading, length)]
  if (towardTheJunction) ends.reverse()
  return wallOf(`thick-${heading}`, ends, thickness)
}

/** The heading at which a wall from the origin has a face that goes through `point`. */
export function headingWithFaceThrough({ x, y }: Point, thickness: number): number {
  const radians = Math.atan2(y, x) + Math.asin(thickness / 2 / Math.hypot(x, y))
  return (radians * HALF_TURN_DEGREES) / Math.PI
}

export interface RoomAtTheOrigin {
  /** The headings of the two walls of the room that leave the origin. */
  readonly headings: readonly [number, number]
  readonly farSideX?: number
  /** The thickness of the second of those two walls, if it is not 114 mm. */
  readonly downThickness?: number
}

/** A room of 114 mm walls with a corner at the origin, closed on a far side. */
export function roomAtTheOrigin(room: RoomAtTheOrigin): Wall[] {
  const { headings, farSideX = FAR_SIDE_X_MM, downThickness } = room
  const [up, down] = [towards(headings[0]), towards(headings[1])]
  const upCorner = at(farSideX, up.y)
  const downCorner = at(farSideX, down.y)
  return [
    wallOf('up', [at(0, 0), up]),
    wallOf('top', [up, upCorner]),
    wallOf('far', [upCorner, downCorner]),
    wallOf('bottom', [downCorner, down]),
    wallOf('down', [down, at(0, 0)], downThickness),
  ]
}

/** True when the ring goes through the points one after the other, in either direction. */
export const runsThrough = (ring: readonly Point[], points: readonly Point[]): boolean =>
  points.slice(1).every((point, index) => inARow(ring, [points[index]!, point]))
