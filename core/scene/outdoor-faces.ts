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
import { edgesByWallId } from '../topology/wall-face-records'

/** A stretch of one side of a wall that stands in the weather. */
export interface OutdoorFace {
  /** As a `wall-face` ref takes it, with no `wall:` prefix. */
  wallId: string
  side: 'left' | 'right'
  /** Along the wall from its start, in millimeters. */
  fromMm: number
  toMm: number
}

/** A place on one side of a wall, measured along the wall from its start. */
interface WallSidePlace {
  wallId: string
  side: 'left' | 'right'
  alongMm: number
}

/** The outdoor face that holds a place on a side of a wall; both ends of a face count as on it. */
export function outdoorFaceAt(
  faces: readonly OutdoorFace[],
  { wallId, side, alongMm }: WallSidePlace,
): OutdoorFace | undefined {
  return faces.find(
    (face) =>
      face.wallId === wallId &&
      face.side === side &&
      face.fromMm <= alongMm &&
      alongMm <= face.toMm,
  )
}

/** A part of a wall between two junctions, with the room on each side of it. */
interface WallPiece {
  fromJunction: number
  toJunction: number
  fromMm: number
  toMm: number
  middle: Point
  left: PlanRoom | undefined
  right: PlanRoom | undefined
}

function stretchesOf(
  network: WallNetwork,
  wallId: string,
  side: WallSide,
): readonly WallFaceStretch[] {
  return network.faces.find((face) => face.wallId === wallId && face.side === side)?.stretches ?? []
}

function wallPieces(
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

/**
 * Tells whether a point lies in a room with a roof. The rings of the rooms come from the walls,
 * because a stored outline can leave out a wall that stands in the room.
 */
function roofedRoomTest({ network, rooms }: FloorPlanGeometry): (point: Point) => boolean {
  const roofedRegions = derivePlanRooms(network)
    .filter((_, index) => rooms[index]?.openToSky !== true)
    .map(({ polygon, holes }): PlanRegion => ({ outline: polygon, holes: holes ?? [] }))
  return (point) => roofedRegions.some((region) => pointInRegion(point, region))
}

/**
 * True when the side has a room with no roof. A side with no room is outdoors when the other side
 * has a room, or when the piece stands in no roofed room.
 */
function isOutdoors(
  piece: WallPiece,
  side: OutdoorFace['side'],
  isInRoofedRoom: (point: Point) => boolean,
): boolean {
  const room = piece[side]
  if (room !== undefined) return room.openToSky === true
  const roomBehind = side === 'left' ? piece.right : piece.left
  return roomBehind !== undefined || !isInRoofedRoom(piece.middle)
}

/** The pieces with each run of pieces that meet end to end joined into one. */
function joinedPieces(pieces: readonly WallPiece[]): WallPiece[] {
  return pieces.reduce<WallPiece[]>((joined, piece) => {
    const previous = joined[joined.length - 1]
    return previous?.toJunction === piece.fromJunction
      ? [...joined.slice(0, -1), { ...previous, toJunction: piece.toJunction, toMm: piece.toMm }]
      : [...joined, piece]
  }, [])
}

/** The stretches of the wall sides of a story that stand in the weather, in wall order. */
export function outdoorFaces(geometry: FloorPlanGeometry): OutdoorFace[] {
  const edgesOfWall = edgesByWallId(geometry.network.edges)
  const isInRoofedRoom = roofedRoomTest(geometry)
  return geometry.network.walls.flatMap((wall) => {
    const pieces = wallPieces(geometry, wall, edgesOfWall.get(wall.id) ?? [])
    return (['left', 'right'] as const).flatMap((side) =>
      joinedPieces(pieces.filter((piece) => isOutdoors(piece, side, isInRoofedRoom))).map(
        ({ fromMm, toMm }) => ({
          wallId: wall.id,
          side,
          fromMm,
          toMm,
        }),
      ),
    )
  })
}
