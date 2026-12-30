import {
  exteriorRegionRef,
  outdoorFacesOfStory,
  outdoorSidesOf,
  rawWallId,
  storyExteriorOf,
  storyExteriorRef,
  storyHasCladding,
  surfaceKey,
  type FinishRegion,
  type Project,
  type SceneGraph,
  type SurfaceRef,
  type WallSceneNode,
} from '../../core'

/** What the paint target of a selection is read from. */
export interface PaintTargetScene {
  readonly graph: SceneGraph
  readonly paint: Project['paint']
  /** Absent when no finish region can be the active surface. */
  readonly finishRegions?: readonly FinishRegion[] | undefined
  /** The id of the one entity that was selected before this change, if there was one. */
  readonly selectedBefore?: string | undefined
}

/**
 * The surface that a selection of these walls targets outdoors. On a story with no cladding it is the
 * outside of the whole story. On a clad one it is the first outdoor face with a cladding of its own,
 * or else the first outdoor face. Undefined when no side of the walls stands outdoors. The walls are
 * one wall, or the facets of one bay by their index, so they stand on one story.
 */
export function outdoorPaintTarget(
  walls: readonly WallSceneNode[],
  { graph, paint }: PaintTargetScene,
): SurfaceRef | undefined {
  const [firstWall] = walls
  if (firstWall === undefined) return undefined
  const story = storyExteriorOf(graph, firstWall.floorId)
  const surfaces = walls.flatMap((wall) => {
    const wallId = rawWallId(wall)
    return outdoorSidesOf(story.outdoorFaces, wallId).map((side) => exteriorRegionRef(wallId, side))
  })
  if (surfaces.length > 0 && !storyHasCladding(paint, story)) return storyExteriorRef(story.floorId)
  return surfaces.find((surface) => paint?.[surfaceKey(surface)] !== undefined) ?? surfaces[0]
}

/** Whether a surface is the outside of the story on which one of these walls stands outdoors. */
export function isStoryExteriorOfWalls(
  surface: SurfaceRef,
  walls: readonly WallSceneNode[],
  graph: Pick<SceneGraph, 'planGeometry'>,
): boolean {
  if (surface.kind !== 'story-exterior') return false
  const faces = outdoorFacesOfStory(graph, surface.floorId)
  return walls.some((wall) => outdoorSidesOf(faces, rawWallId(wall)).length > 0)
}
