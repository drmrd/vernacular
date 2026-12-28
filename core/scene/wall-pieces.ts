import { midpoint } from '../geometry/point'
import { pointInRegion, type PlanRegion } from '../geometry/region-difference'
import { projectOntoPath } from '../geometry/wall-path'
import type { Point } from '../model/types'
import {
  derivePlanRooms,
  type FloorPlanGeometry,
  type NetworkEdge,
  type NetworkWall,
  type PlanRoom,
  type WallFaceStretch,
  type WallNetwork,
  type WallSide,
} from '../topology/floor-plan-geometry'

/** A stretch of a wall, with the room along each side of it. */
export interface WallSpan {
  fromMm: number
  toMm: number
  middle: Point
  left: PlanRoom | undefined
  right: PlanRoom | undefined
}

/** A part of a wall between two junctions. */
export interface WallPiece extends WallSpan {
  fromJunction: number
  toJunction: number
}

function stretchesOf(
  network: WallNetwork,
  wallId: string,
  side: WallSide,
): readonly WallFaceStretch[] {
  return network.faces.find((face) => face.wallId === wallId && face.side === side)?.stretches ?? []
}

export function wallPieces(
  { network, rooms }: FloorPlanGeometry,
  wall: NetworkWall,
  edges: readonly NetworkEdge[],
): WallPiece[] {
  const leftStretches = stretchesOf(network, wall.id, 'positive')
  const rightStretches = stretchesOf(network, wall.id, 'negative')
  const pieceOf = (edge: NetworkEdge): WallPiece => {
    const fromMm = projectOntoPath(wall.path, edge.path.start).along
    const toMm = projectOntoPath(wall.path, edge.path.end).along
    const middleMm = (fromMm + toMm) / 2
    const roomAlong = (stretches: readonly WallFaceStretch[]): PlanRoom | undefined => {
      const held = stretches.find(
        (stretch) => stretch.fromMm <= middleMm && middleMm <= stretch.toMm,
      )
      return held?.roomIndex === undefined ? undefined : rooms[held.roomIndex]
    }
    const left = roomAlong(leftStretches)
    const right = roomAlong(rightStretches)
    const middle = midpoint(edge.path.start, edge.path.end)
    return { fromJunction: edge.from, toJunction: edge.to, fromMm, toMm, middle, left, right }
  }
  return edges.map(pieceOf)
}

type RoomAtPoint = (point: Point) => PlanRoom | undefined

/**
 * Finds the room with a roof that a point lies in. The rings of the rooms come from the walls,
 * because a stored outline can leave out a wall that stands in the room.
 */
export function roofedRoomFinder({ network, rooms }: FloorPlanGeometry): RoomAtPoint {
  const roofed = derivePlanRooms(network).flatMap(({ polygon, holes }, index) => {
    const room = rooms[index]
    const region: PlanRegion = { outline: polygon, holes: holes ?? [] }
    return room === undefined || room.openToSky === true ? [] : [{ room, region }]
  })
  return (point) => roofed.find(({ region }) => pointInRegion(point, region))?.room
}

/**
 * The room with a roof that a side faces, or undefined for a side that stands outdoors. A side
 * with no room along it is outdoors when the other side has a room; else the span stands free, in
 * the room around it or in none.
 */
export function roofedRoomBeside(
  span: WallSpan,
  side: 'left' | 'right',
  roofedRoomAt: RoomAtPoint,
): PlanRoom | undefined {
  const room = span[side]
  if (room !== undefined) return room.openToSky === true ? undefined : room
  const roomBehind = side === 'left' ? span.right : span.left
  return roomBehind === undefined ? roofedRoomAt(span.middle) : undefined
}

/** The pieces with each run of pieces that meet end to end joined into one. */
export function joinedPieces(pieces: readonly WallPiece[]): WallPiece[] {
  return pieces.reduce<WallPiece[]>((joined, piece) => {
    const previous = joined[joined.length - 1]
    return previous?.toJunction === piece.fromJunction
      ? [...joined.slice(0, -1), { ...previous, toJunction: piece.toJunction, toMm: piece.toMm }]
      : [...joined, piece]
  }, [])
}
