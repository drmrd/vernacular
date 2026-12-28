import { pointAlong } from '../geometry/wall-path'
import { roomSurfaceRef, storySurfaceOf, type SurfaceRef } from '../model/paint'
import type { PaintMap } from '../paint/room-finish'
import { surfaceDrawnAs, type SurfaceDrawList } from '../paint/surface-drawn-as'
import type { FloorPlanGeometry, NetworkWall, PlanRoom } from '../topology/floor-plan-geometry'
import { edgesByWallId } from '../topology/wall-face-records'
import {
  joinedPieces,
  roofedRoomBeside,
  roofedRoomFinder,
  wallPieces,
  type WallSpan,
} from './wall-pieces'

/** A stretch of one side of a wall toward one room with a roof. */
export interface IndoorFace {
  /** As a `wall-face` ref takes it, with no `wall:` prefix. */
  wallId: string
  side: 'left' | 'right'
  /**
   * Along the wall from its start, in millimeters, between junctions on the center line, as in
   * `OutdoorFace`. The visible face ends up to half a neighbor's thickness from there.
   */
  fromMm: number
  toMm: number
  room: { readonly id: string; readonly floorId: string; readonly recordId?: string }
}

/** The bands of wall over the bays of a wall. The network has no edge there, so no room beside. */
function spansOverBays({ path, openStretches = [] }: NetworkWall): WallSpan[] {
  return openStretches.map(({ from, to }) => ({
    fromMm: from,
    toMm: to,
    middle: pointAlong(path, (from + to) / 2),
    left: undefined,
    right: undefined,
  }))
}

/** The stretches of the wall sides of a story that face a room with a roof, in wall order. */
export function indoorFaces(geometry: FloorPlanGeometry): IndoorFace[] {
  const { floorId, network } = geometry
  const edgesOfWall = edgesByWallId(network.edges)
  const roofedRoomAt = roofedRoomFinder(geometry)
  return network.walls.flatMap((wall) => {
    const pieces = wallPieces(geometry, wall, edgesOfWall.get(wall.id) ?? [])
    const overBays = spansOverBays(wall)
    return (['left', 'right'] as const).flatMap((side) => {
      const roomBeside = (span: WallSpan) => roofedRoomBeside(span, side, roofedRoomAt)
      const facesToward = (room: PlanRoom): IndoorFace[] => {
        const isToward = (span: WallSpan): boolean => roomBeside(span) === room
        const spans = [...joinedPieces(pieces.filter(isToward)), ...overBays.filter(isToward)]
        const { id, recordId } = room
        const roomOfFace = { id, floorId, ...(recordId !== undefined && { recordId }) }
        return spans.map(({ fromMm, toMm }) => ({
          wallId: wall.id,
          side,
          fromMm,
          toMm,
          room: roomOfFace,
        }))
      }
      const rooms = new Set([...pieces, ...overBays].map(roomBeside))
      return [...rooms]
        .flatMap((room) => (room === undefined ? [] : facesToward(room)))
        .sort((one, other) => one.fromMm - other.fromMm)
    })
  })
}

export interface DrawnIndoorFace extends IndoorFace {
  /** The surface whose finish the stretch draws; the whole side when nothing is painted. */
  surface: SurfaceRef
}

/** The whole side of the wall, the walls of its room, then the walls of the story. */
function indoorFaceDrawList({ wallId, side, room }: IndoorFace): SurfaceDrawList {
  const roomWalls = roomSurfaceRef('room-walls', room)
  return [
    { kind: 'wall-face', wallId, side },
    // A room without a record has a key only to compare by, and no stored entry is its own.
    ...(room.recordId === undefined ? [] : [roomWalls]),
    storySurfaceOf(roomWalls),
  ]
}

/** The indoor faces of a story, each with the surface whose finish it draws. */
export function drawnIndoorFaces(
  geometry: FloorPlanGeometry,
  paint: PaintMap | undefined,
): DrawnIndoorFace[] {
  return indoorFaces(geometry).map((face) => ({
    ...face,
    surface: surfaceDrawnAs(paint, indoorFaceDrawList(face)),
  }))
}
