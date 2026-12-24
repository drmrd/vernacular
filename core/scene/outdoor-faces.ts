import { projectOntoPath } from '../geometry/wall-path'
import type {
  FloorPlanGeometry,
  NetworkEdge,
  NetworkWall,
  PlanRoom,
  WallFaceStretch,
  WallNetwork,
  WallSide,
} from '../topology/floor-plan-geometry'
import { isLoopEdge } from '../topology/wall-face-records'

/** A stretch of one side of a wall that stands in the weather. */
export interface OutdoorFace {
  /** As a `wall-face` ref takes it, with no `wall:` prefix. */
  wallId: string
  side: 'left' | 'right'
  /** Along the wall from its start, in millimeters. */
  fromMm: number
  toMm: number
}

/** A part of a wall between two junctions, with the room on each side of it. */
interface WallPiece {
  /** The junction where the piece starts. */
  from: number
  /** The junction where the piece ends. */
  to: number
  fromMm: number
  toMm: number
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

function wallPieces({ network, rooms }: FloorPlanGeometry, wall: NetworkWall): WallPiece[] {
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
    return { from: edge.from, to: edge.to, fromMm, toMm, left, right }
  }
  return network.edges.filter((edge) => edge.wallId === wall.id && !isLoopEdge(edge)).map(pieceOf)
}

/** True when the side has a room with no roof, or has no room while the other side has one. */
function isOutdoors(piece: WallPiece, side: OutdoorFace['side']): boolean {
  const room = piece[side]
  const roomBehind = side === 'left' ? piece.right : piece.left
  return room === undefined ? roomBehind !== undefined : room.openToSky === true
}

/** The pieces with each run of pieces that meet end to end joined into one. */
function joinedPieces(pieces: readonly WallPiece[]): WallPiece[] {
  return pieces.reduce<WallPiece[]>((joined, piece) => {
    const previous = joined[joined.length - 1]
    return previous?.to === piece.from
      ? [...joined.slice(0, -1), { ...previous, to: piece.to, toMm: piece.toMm }]
      : [...joined, piece]
  }, [])
}

/** The stretches of the wall sides of a story that stand in the weather, in wall order. */
export function outdoorFaces(geometry: FloorPlanGeometry): OutdoorFace[] {
  return geometry.network.walls.flatMap((wall) => {
    const pieces = wallPieces(geometry, wall)
    return (['left', 'right'] as const).flatMap((side) =>
      joinedPieces(pieces.filter((piece) => isOutdoors(piece, side))).map(({ fromMm, toMm }) => ({
        wallId: wall.id,
        side,
        fromMm,
        toMm,
      })),
    )
  })
}
