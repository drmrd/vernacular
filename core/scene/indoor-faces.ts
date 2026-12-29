import { pointAlong } from '../geometry/wall-path'
import { roomSurfaceRef, storySurfaceOf, type SurfaceRef } from '../model/paint'
import { ownPaintKey, type PaintMap } from '../paint/room-finish'
import { surfaceDrawnAs, type SurfaceDrawList } from '../paint/surface-drawn-as'
import type { FloorPlanGeometry, NetworkWall, PlanRoom } from '../topology/floor-plan-geometry'
import { edgesByWallId } from '../topology/wall-face-records'
import { wallFaceAt } from './outdoor-faces'
import type { SceneGraph } from './scene-graph'
import {
  joinedPieces,
  roofedRoomBeside,
  roofedRoomFinder,
  wallPieces,
  type WallPiece,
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

/**
 * The open stretches of the bays of a wall. The network has no edge there, so no room beside. One
 * that is open to the ceiling counts too, although no wall is drawn there.
 */
function spansOverBays({ path, openStretches = [] }: NetworkWall): WallSpan[] {
  return openStretches.map(({ from, to }) => ({
    fromMm: from,
    toMm: to,
    middle: pointAlong(path, (from + to) / 2),
    left: undefined,
    right: undefined,
  }))
}

/** The spans that both sides of one wall are read from. */
interface WallSpans {
  wallId: string
  floorId: string
  pieces: readonly WallPiece[]
  overBays: readonly WallSpan[]
}

/** The spans of one side that face one room. Only the pieces are joined. */
interface RoomSpans {
  pieces: WallPiece[]
  overBays: WallSpan[]
}

function spansByRoom(
  { pieces, overBays }: WallSpans,
  roomBeside: (span: WallSpan) => PlanRoom | undefined,
): Map<PlanRoom, RoomSpans> {
  const byRoom = new Map<PlanRoom, RoomSpans>()
  const spansBeside = (span: WallSpan): RoomSpans | undefined => {
    const room = roomBeside(span)
    if (room === undefined) return undefined
    const spans = byRoom.get(room) ?? { pieces: [], overBays: [] }
    byRoom.set(room, spans)
    return spans
  }
  for (const piece of pieces) spansBeside(piece)?.pieces.push(piece)
  for (const span of overBays) spansBeside(span)?.overBays.push(span)
  return byRoom
}

function facesOfSide(
  wall: WallSpans,
  side: IndoorFace['side'],
  roofedRoomAt: ReturnType<typeof roofedRoomFinder>,
): IndoorFace[] {
  const { wallId, floorId } = wall
  const byRoom = spansByRoom(wall, (span) => roofedRoomBeside(span, side, roofedRoomAt))
  return [...byRoom]
    .flatMap(([{ id, recordId }, { pieces, overBays }]) => {
      const room = { id, floorId, ...(recordId !== undefined && { recordId }) }
      const spans = [...joinedPieces(pieces), ...overBays]
      return spans.map(({ fromMm, toMm }) => ({ wallId, side, fromMm, toMm, room }))
    })
    .sort((one, other) => one.fromMm - other.fromMm)
}

/** The stretches of the wall sides of a story that face a room with a roof, in wall order. */
export function indoorFaces(geometry: FloorPlanGeometry): IndoorFace[] {
  const { floorId, network } = geometry
  const edgesOfWall = edgesByWallId(network.edges)
  const roofedRoomAt = roofedRoomFinder(geometry)
  return network.walls.flatMap((wall) => {
    const pieces = wallPieces(geometry, wall, edgesOfWall.get(wall.id) ?? [])
    const spans = { wallId: wall.id, floorId, pieces, overBays: spansOverBays(wall) }
    return (['left', 'right'] as const).flatMap((side) => facesOfSide(spans, side, roofedRoomAt))
  })
}

function planGeometryOfStory(
  graph: Pick<SceneGraph, 'planGeometry'>,
  floorId: string,
): FloorPlanGeometry | undefined {
  return graph.planGeometry?.find((candidate) => candidate.floorId === floorId)
}

/** The indoor faces of one story; none when the graph has no plan geometry for it. */
export function indoorFacesOfStory(
  graph: Pick<SceneGraph, 'planGeometry'>,
  floorId: string,
): readonly IndoorFace[] {
  const geometry = planGeometryOfStory(graph, floorId)
  return geometry === undefined ? [] : indoorFaces(geometry)
}

/** The stretch toward a room that holds a place along a wall side, or the first stretch of the side with no place. */
export function indoorFaceAt(
  faces: readonly IndoorFace[],
  { wallId, side, alongMm }: { wallId: string; side: 'left' | 'right'; alongMm?: number },
): IndoorFace | undefined {
  return alongMm === undefined
    ? faces.find((face) => face.wallId === wallId && face.side === side)
    : wallFaceAt(faces, { wallId, side, alongMm })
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
    ...(ownPaintKey(roomWalls) === undefined ? [] : [roomWalls]),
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

/** `drawnIndoorFaces` of one story; none when the graph has no plan geometry for it. */
export function drawnIndoorFacesOfStory(
  graph: Pick<SceneGraph, 'planGeometry'>,
  floorId: string,
  paint: PaintMap | undefined,
): readonly DrawnIndoorFace[] {
  const geometry = planGeometryOfStory(graph, floorId)
  return geometry === undefined ? [] : drawnIndoorFaces(geometry, paint)
}
