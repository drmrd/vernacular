import {
  indoorFacesOfStory,
  rawWallId,
  storyExteriorRef,
  type FinishRegionScope,
  type RoomSceneNode,
  type SceneGraph,
  type SurfaceRef,
  type WallSceneNode,
} from '../../core'
import { isStoryExteriorOfWalls, type PaintTargetScene } from './outdoor-paint-target'

type AreasOfProject = Pick<PaintTargetScene, 'finishRegions'>

/** Whether a surface is an area of the room. A room that is open to the sky shows none. */
export function isAreaOfRoom(
  surface: SurfaceRef,
  { recordId, openToSky }: RoomSceneNode,
  { finishRegions = [] }: AreasOfProject,
): boolean {
  if (surface.kind !== 'finish-region' || recordId === undefined || openToSky === true) return false
  return finishRegions.some(
    ({ id, scope }) =>
      id === surface.regionId && scope.kind === 'room' && scope.roomRecordId === recordId,
  )
}

/** Whether one of the walls faces the room of the scope, or stands outdoors on its story. */
function isScopeOfWalls(
  scope: FinishRegionScope,
  walls: readonly WallSceneNode[],
  graph: Pick<SceneGraph, 'planGeometry'>,
): boolean {
  if (scope.kind === 'story-exterior') {
    return isStoryExteriorOfWalls(storyExteriorRef(scope.floorId), walls, graph)
  }
  return walls.some((wall) =>
    indoorFacesOfStory(graph, wall.floorId).some(
      ({ wallId, room }) => wallId === rawWallId(wall) && room.recordId === scope.roomRecordId,
    ),
  )
}

/** Whether a surface is an area of a room that one of these walls faces, or of the outside of the
 *  story on which one of them stands outdoors. */
export function isAreaOfWalls(
  surface: SurfaceRef,
  walls: readonly WallSceneNode[],
  { finishRegions = [], ...graph }: Pick<SceneGraph, 'planGeometry'> & AreasOfProject,
): boolean {
  if (surface.kind !== 'finish-region') return false
  const area = finishRegions.find(({ id }) => id === surface.regionId)
  return area !== undefined && isScopeOfWalls(area.scope, walls, graph)
}
