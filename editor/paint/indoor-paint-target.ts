import {
  indoorFaceAt,
  indoorFacesOfStory,
  indoorFaceStartSurface,
  rawWallId,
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
 * Whether a surface is the walls of a room that a stretch of the wall starts on. A side with a finish
 * of its own starts on itself. The room is compared by its id, because its record can be newer than
 * the surface.
 */
export function startsOnRoomWalls(
  surface: SurfaceRef,
  wall: WallSceneNode,
  { graph, paint }: PaintTargetScene,
): boolean {
  if (surface.kind !== 'room-walls') return false
  const wallId = rawWallId(wall)
  return indoorFacesOfStory(graph, surface.floorId).some(
    (face) =>
      face.wallId === wallId &&
      face.room.id === surface.roomId &&
      indoorFaceStartSurface(face, paint).kind === 'room-walls',
  )
}

/** Whether a surface is the walls of a room that one of these walls faces. */
export function isRoomWallsOfWalls(
  surface: SurfaceRef,
  walls: readonly WallSceneNode[],
  graph: Pick<SceneGraph, 'planGeometry'>,
): boolean {
  if (surface.kind !== 'room-walls') return false
  const wallIds = walls.map(rawWallId)
  return indoorFacesOfStory(graph, surface.floorId).some(
    (face) => face.room.id === surface.roomId && wallIds.includes(face.wallId),
  )
}
