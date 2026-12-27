import {
  WALL_NODE_PREFIX,
  exteriorRegionRef,
  outdoorFacesOfStory,
  outdoorSidesOf,
  surfaceKey,
  type Project,
  type SceneGraph,
  type SurfaceRef,
  type WallSceneNode,
} from '../../core'

/** What the paint target of a selection is read from. */
export interface PaintTargetScene {
  readonly graph: SceneGraph
  readonly paint: Project['paint']
}

/**
 * The outdoor face that a selection of these walls targets: the first one with a cladding of its
 * own, or else the first one. Undefined when no side of the walls stands outdoors. The walls are one
 * wall, or the facets of one bay by their index, so they stand on one story.
 */
export function outdoorPaintTarget(
  walls: readonly WallSceneNode[],
  { graph, paint }: PaintTargetScene,
): SurfaceRef | undefined {
  const [firstWall] = walls
  if (firstWall === undefined) return undefined
  const faces = outdoorFacesOfStory(graph, firstWall.floorId)
  const surfaces = walls.flatMap((wall) => {
    const wallId = wall.id.slice(WALL_NODE_PREFIX.length)
    return outdoorSidesOf(faces, wallId).map((side) => exteriorRegionRef(wallId, side))
  })
  return surfaces.find((surface) => paint?.[surfaceKey(surface)] !== undefined) ?? surfaces[0]
}
