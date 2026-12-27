import { distance } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { deriveRooms, type Room } from './rooms'

/** The expected points are written to one decimal place or worked out in full. */
const POINT_TOLERANCE_MM = 0.1
const BEND_DEGREES = 15
const HALF_TURN_DEGREES = 180
const BEND = (BEND_DEGREES * Math.PI) / HALF_TURN_DEGREES
/** Below this sine two sides of a ring lie along one line. */
const ONE_LINE_SINE = 1e-6
const LEG_MM = 3000
const THICK_MM = 610
const THIN_MM = 114

/** Where the thin wall of the room ends, 3000 mm on from the thick one at 15 degrees. */
const BEND_END: Point = { x: LEG_MM + LEG_MM * Math.cos(BEND), y: LEG_MM * Math.sin(BEND) }

/** The corners of a room whose first wall is 610 mm thick and whose other four are 114 mm. */
export const STEP_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: LEG_MM, y: 0 },
  BEND_END,
  { x: BEND_END.x, y: 4000 },
  { x: 0, y: 4000 },
]

export const stepThickness = (side: number): number => (side === 0 ? THICK_MM : THIN_MM)

/** How far above or below its start a face of the bent wall meets the end of the thick wall. */
export const BENT_FACE_MM = THIN_MM / 2 / Math.cos(BEND)

/** Where the outer faces of the bent wall and of the wall after it cross. */
export const BENT_OUTER_CORNER: Point = {
  x: BEND_END.x + THIN_MM / 2,
  y: (BEND_END.x + THIN_MM / 2 - LEG_MM) * Math.tan(BEND) - BENT_FACE_MM,
}

export interface Drawing {
  readonly mirrored?: boolean
  readonly reversed?: boolean
}

/** The walls of the step room with ids `step-<side>`, mirrored in y or each drawn end to start. */
export function stepWalls({ mirrored = false, reversed = false }: Drawing = {}): Wall[] {
  const placed = ({ x, y }: Point): Point => ({ x, y: mirrored ? -y : y })
  return STEP_CORNERS.map((corner, side) => {
    const ends = [placed(corner), placed(STEP_CORNERS[(side + 1) % STEP_CORNERS.length]!)]
    const [start, end] = reversed ? ends.reverse() : ends
    return createWall(start!, end!, { id: `step-${side}`, thickness: stepThickness(side) })
  })
}

const isAt = (point: Point | undefined, wanted: Point): boolean =>
  point !== undefined && distance(point, wanted) < POINT_TOLERANCE_MM

/** The room of walls that enclose exactly one. */
export function onlyRoom(walls: readonly Wall[]): Room {
  const [room, ...others] = deriveRooms(walls)
  if (room === undefined || others.length > 0) throw new Error('expected one room')
  return room
}

/** True when the ring goes straight from one of the two points to the other. */
export function inARow(ring: readonly Point[], [first, second]: readonly [Point, Point]): boolean {
  return ring.some((point, index) => {
    const next = ring[(index + 1) % ring.length]
    return (isAt(point, first) && isAt(next, second)) || (isAt(point, second) && isAt(next, first))
  })
}

/** The ring turned to start at its point nearest to `first`; the direction stays. */
export function startingAt(ring: readonly Point[], first: Point): Point[] {
  const distances = ring.map((point) => distance(point, first))
  const offset = distances.indexOf(Math.min(...distances))
  return [...ring.slice(offset), ...ring.slice(0, offset)]
}

export const hasPoint = (ring: readonly Point[], wanted: Point): boolean =>
  ring.some((point) => isAt(point, wanted))

/** The points of a ring that repeat their neighbor, or where the ring runs back on itself. */
export function spikesAndRepeats(ring: readonly Point[]): Point[] {
  return ring.filter((point, index) => {
    const before = ring[(index + ring.length - 1) % ring.length]!
    const after = ring[(index + 1) % ring.length]!
    const into = { x: point.x - before.x, y: point.y - before.y }
    const out = { x: after.x - point.x, y: after.y - point.y }
    const lengths = Math.hypot(into.x, into.y) * Math.hypot(out.x, out.y)
    if (distance(point, after) < POINT_TOLERANCE_MM) return true
    const sine = Math.abs(into.x * out.y - into.y * out.x) / lengths
    return into.x * out.x + into.y * out.y < 0 && sine < ONE_LINE_SINE
  })
}
