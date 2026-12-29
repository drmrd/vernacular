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
 * Whether a surface is the walls of a room that a stretch of the wall starts on. A side with a finish
 * of its own starts on itself.
 */
export function startsOnRoomWalls(
  surface: SurfaceRef,
  wall: WallSceneNode,
  { graph, paint }: PaintTargetScene,
): boolean {
  return stretchesTowardRoom(surface, [wall], graph).some(
    (face) => indoorFaceStartSurface(face, paint).kind === 'room-walls',
  )
}

/** Whether a surface is the walls of a room that one of these walls faces. */
export function isRoomWallsOfWalls(
  surface: SurfaceRef,
  walls: readonly WallSceneNode[],
  graph: Pick<SceneGraph, 'planGeometry'>,
): boolean {
  return stretchesTowardRoom(surface, walls, graph).length > 0
}
