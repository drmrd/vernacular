import {
  indoorFaceAt,
  indoorFacesOfStory,
  indoorFaceStartSurface,
  rawWallId,
  type IndoorFace,
  type SceneGraph,
  type SurfaceRef,
  type WallSceneNode,
} from '../../core'
import type { PaintTargetScene } from './outdoor-paint-target'

/**
 * The surface that a selected wall with no outdoor face starts on: that of the first stretch of its
 * left side. Such a wall faces a room on both sides or on neither, so its right side is not asked.
 * Undefined when it faces no room, as in a graph with no plan geometry.
 */
export function indoorPaintTarget(
  wall: WallSceneNode,
  { graph, paint }: PaintTargetScene,
): SurfaceRef | undefined {
  const faces = indoorFacesOfStory(graph, wall.floorId)
  const face = indoorFaceAt(faces, { wallId: rawWallId(wall), side: 'left' })
  return face && indoorFaceStartSurface(face, paint)
}

/**
 * The stretches of these walls toward the room whose walls a surface is, and none for any other kind
 * of surface. The room is compared by its id, because its record can be newer than the surface.
 */
function stretchesTowardRoom(
  surface: SurfaceRef,
  walls: readonly WallSceneNode[],
  graph: Pick<SceneGraph, 'planGeometry'>,
): readonly IndoorFace[] {
  if (surface.kind !== 'room-walls') return []
  const wallIds = walls.map(rawWallId)
  return indoorFacesOfStory(graph, surface.floorId).filter(
    (face) => face.room.id === surface.roomId && wallIds.includes(face.wallId),
  )
}

/**
 * Where a newly selected wall starts while `surface` is the target. When `surface` is the walls of a
 * room that the wall faces, that is `surface` itself if a stretch toward the room has no finish of
 * its own, or else the finished side of the first such stretch. Undefined when the wall has no
 * stretch toward that room, and for any other kind of surface.
 */
export function startSurfaceTowardRoom(
  surface: SurfaceRef,
  wall: WallSceneNode,
  { graph, paint }: PaintTargetScene,
): SurfaceRef | undefined {
  const starts = stretchesTowardRoom(surface, [wall], graph).map((face) =>
    indoorFaceStartSurface(face, paint),
  )
  return starts.some((start) => start.kind === 'room-walls') ? surface : starts[0]
}

/** Whether a surface is the walls of a room that one of these walls faces. */
export function isRoomWallsOfWalls(
  surface: SurfaceRef,
  walls: readonly WallSceneNode[],
  graph: Pick<SceneGraph, 'planGeometry'>,
): boolean {
  return stretchesTowardRoom(surface, walls, graph).length > 0
}
