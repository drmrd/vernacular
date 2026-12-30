import {
  finishRegionsOfRoom,
  indoorFacesOfStory,
  rawWallId,
  roomSurfaceRef,
  storyExteriorRef,
  type FinishRegion,
  type FinishRegionScope,
  type RoomSceneNode,
  type SceneGraph,
  type SurfaceRef,
  type WallSceneNode,
} from '../../core'
import { isAreaOn } from './area-surface'
import { isStoryExteriorOfWalls, type PaintTargetScene } from './outdoor-paint-target'

type AreasOfProject = Pick<PaintTargetScene, 'finishRegions'>

/** The area that a surface is, or nothing when it is no area of the project. */
function areaAt(surface: SurfaceRef, { finishRegions }: AreasOfProject): FinishRegion | undefined {
  if (surface.kind !== 'finish-region') return undefined
  return finishRegions?.find(({ id }) => id === surface.regionId)
}

/** Whether a surface is an area of the room. A room that is open to the sky shows none. */
export function isAreaOfRoom(
  surface: SurfaceRef,
  { recordId, openToSky }: RoomSceneNode,
  areas: AreasOfProject,
): boolean {
  if (surface.kind !== 'finish-region' || recordId === undefined || openToSky === true) return false
  return finishRegionsOfRoom(areas, recordId).some(({ id }) => id === surface.regionId)
}

/** The walls of the room that an area is in, or the surface itself when it is no area of a room. */
export function roomWallsOfArea(surface: SurfaceRef, scene: PaintTargetScene): SurfaceRef {
  const scope = areaAt(surface, scene)?.scope
  if (scope?.kind !== 'room') return surface
  const room = scene.graph.rooms.find(({ recordId }) => recordId === scope.roomRecordId)
  return room ? roomSurfaceRef('room-walls', room) : surface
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

/** Whether a surface is an area with a part on the walls of a room that one of these walls faces, or
 *  on the outside of the story on which one of them stands outdoors. */
export function isAreaOfWalls(
  surface: SurfaceRef,
  walls: readonly WallSceneNode[],
  { finishRegions, ...graph }: Pick<SceneGraph, 'planGeometry'> & AreasOfProject,
): boolean {
  const area = areaAt(surface, { finishRegions })
  return area !== undefined && isAreaOn(area, 'walls') && isScopeOfWalls(area.scope, walls, graph)
}
