import {
  distanceAlongWall,
  elementKey,
  indoorFaceAt,
  indoorFacesOfStory,
  indoorFaceStartSurface,
  surfaceKey,
  type ElementRef,
  type Point,
  type Project,
  type SceneGraph,
  type SurfaceRef,
} from '../../core'

/** A click on a whole side of a wall. */
export interface WallSideClick {
  /** The whole side that was hit. */
  surface: Extract<SurfaceRef, { kind: 'wall-face' }>
  element: ElementRef
  /** Where the click hit, in plan millimeters. */
  point: Point
  /** Whether the element was the one selected element before the click. */
  isOnlySelected: boolean
  /** The paint target before the click. */
  active: SurfaceRef | null
}

/**
 * The paint target of a click on a wall in a room: the surface that the clicked stretch starts on, or
 * the whole side once the wall is selected and one of the two is the target. A side that faces no room
 * at the click stays as it is. So does a facet of a bay, whose element is the bay and not a wall, for
 * the selected bay does not own the walls of the room.
 */
export function roomWallsClickTarget(
  { surface, element, point, isOnlySelected, active }: WallSideClick,
  { graph, paint }: { graph: SceneGraph; paint: Project['paint'] },
): SurfaceRef {
  const wall = graph.walls.find((candidate) => candidate.id === elementKey(element))
  if (wall === undefined) return surface
  const { wallId, side } = surface
  const alongMm = distanceAlongWall(wall, point)
  const face = indoorFaceAt(indoorFacesOfStory(graph, wall.floorId), { wallId, side, alongMm })
  if (face === undefined) return surface
  const start = indoorFaceStartSurface(face, paint)
  const isTarget = (candidate: SurfaceRef) =>
    active !== null && surfaceKey(active) === surfaceKey(candidate)
  return isOnlySelected && (isTarget(start) || isTarget(surface)) ? surface : start
}
