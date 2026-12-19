import { pointInPolygon } from '../geometry/polygon'
import { distanceToSegment } from '../geometry/segment'
import { directionAngle, subtract } from '../geometry/vector'
import type { Point, Wall } from '../model/types'
import type { Room } from '../topology/rooms'
import { derivePlanRooms } from '../topology/wall-network'
import { wallNetworkFor } from '../topology/wall-network-memo'
import { wallFaceLines } from './wall-face-lines'

/** Which way a turn steps through the stops: 1 is counterclockwise, -1 is clockwise. */
export type TurnDirection = 1 | -1

const FULL_TURN_RAD = 2 * Math.PI
const QUARTER_TURN_RAD = Math.PI / 2
const QUARTER_TURNS_PER_TURN = Array.from(
  { length: FULL_TURN_RAD / QUARTER_TURN_RAD },
  (_, index) => index,
)

/**
 * Two turn stops closer than this are the same stop, and a rotation this close to a stop counts as
 * on it. It is far above float noise from rotated plans and far below any angle a person sets.
 */
const TURN_STOP_TOLERANCE_RAD = 1e-6

/** `angle` reduced into at least zero and less than `turn`; a value within the tolerance below `turn` is zero. */
function reducedIntoTurn(angle: number, turn: number): number {
  const reduced = ((angle % turn) + turn) % turn
  return turn - reduced < TURN_STOP_TOLERANCE_RAD ? 0 : reduced
}

function ringDirections(ring: readonly Point[]): number[] {
  return ring.map((corner, index) =>
    directionAngle(subtract(ring[(index + 1) % ring.length]!, corner)),
  )
}

function roomHolds(room: Room, point: Point): boolean {
  return (
    pointInPolygon(point, room.polygon) &&
    !(room.holes ?? []).some((hole) => pointInPolygon(point, hole))
  )
}

/** The side directions of the room and of every hole in it. */
function directionsOfRoom(room: Room): number[] {
  return [room.polygon, ...(room.holes ?? [])].flatMap(ringDirections)
}

/** The direction of the wall face nearest `point`, or zero when the floor has no wall. */
function directionOfNearestFace(walls: readonly Wall[], point: Point): number[] {
  const nearest = wallFaceLines(walls).reduce<{ direction: number; reachMm: number } | undefined>(
    (best, face) => {
      const reachMm = distanceToSegment(point, face.start, face.end)
      return best === undefined || reachMm < best.reachMm
        ? { direction: directionAngle(subtract(face.end, face.start)), reachMm }
        : best
    },
    undefined,
  )
  return [nearest?.direction ?? 0]
}

/** Each direction with its quarter turns, reduced into one turn, ascending, without repeats. */
function stopsSquareTo(directions: readonly number[]): number[] {
  const stops = directions
    .map((direction) => reducedIntoTurn(direction, QUARTER_TURN_RAD))
    .flatMap((base) => QUARTER_TURNS_PER_TURN.map((quarters) => base + quarters * QUARTER_TURN_RAD))
    .sort((first, second) => first - second)
  return stops.filter(
    (stop, index) => index === 0 || stop - stops[index - 1]! >= TURN_STOP_TOLERANCE_RAD,
  )
}

/**
 * The rotations, in radians from zero up to less than a full turn and ascending, that stand a stack
 * square to the walls around `point`: every side direction of the room that holds the point and of
 * any hole in it, each with its quarter turns. A point in no room takes the directions of the
 * nearest wall face, and a floor with no walls takes the four quarter turns from zero.
 */
export function chimneyTurnStops(walls: readonly Wall[], point: Point): number[] {
  const room = derivePlanRooms(wallNetworkFor(walls)).find((candidate) =>
    roomHolds(candidate, point),
  )
  return stopsSquareTo(
    room === undefined ? directionOfNearestFace(walls, point) : directionsOfRoom(room),
  )
}

/**
 * The stop that follows `rotation` in `direction`, wrapping past the last or first stop. A rotation
 * outside one turn is reduced first, and a rotation within the tolerance of a stop counts as on it.
 */
export function nextTurnStop(
  rotation: number,
  stops: readonly number[],
  direction: TurnDirection,
): number {
  const current = reducedIntoTurn(rotation, FULL_TURN_RAD)
  if (direction === 1) {
    return stops.find((stop) => stop > current + TURN_STOP_TOLERANCE_RAD) ?? stops[0]!
  }
  return stops.filter((stop) => stop < current - TURN_STOP_TOLERANCE_RAD).at(-1) ?? stops.at(-1)!
}
