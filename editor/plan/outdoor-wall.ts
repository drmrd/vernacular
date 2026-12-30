import {
  gableWallsOfStory,
  outdoorExtentOf,
  ownCladdingCount,
  ownCladdingsOnStory,
  pathLength,
  preferencesForUnits,
  rawWallId,
  storyHasCladding,
  type OutdoorExtent,
  type OutdoorFace,
  type Project,
  type SceneGraph,
  type SurfaceRef,
  type UnitPreferences,
  type WallSceneNode,
} from '../../core'

/** What the inspector knows about the cladding of the story that a wall stands on. */
export interface StoryCladding {
  /** Whether the story counts as clad, by the rule of the paint target. */
  readonly hasCladding: boolean
  /** How many walls and bay facets have a cladding of their own on a side that is outdoors now. */
  readonly ownCladdings: number
  /** Every cladding of a wall or bay facet of the story, drawn or not. */
  readonly ownCladdingRefs: readonly SurfaceRef[]
  readonly otherFloorIds: readonly string[]
}

/** What the inspector knows about the sides of a wall that stand in the weather. */
export interface OutdoorWall {
  readonly floorId: string
  readonly extents: Readonly<Record<'left' | 'right', OutdoorExtent>>
  readonly preferences: UnitPreferences
  readonly story: StoryCladding
}

/** What the cladding of a wall or a bay facet depends on. */
export interface WallSurroundings {
  project: Readonly<Project>
  graph: SceneGraph
  /** The outdoor faces of the story that the wall stands on. */
  faces: readonly OutdoorFace[]
}

function storyCladdingOf(
  floorId: string,
  { project, graph, faces }: WallSurroundings,
): StoryCladding {
  const { paint, floors } = project
  const exterior = { floorId, outdoorFaces: faces, gableWalls: gableWallsOfStory(graph, floorId) }
  return {
    hasCladding: storyHasCladding(paint, exterior),
    ownCladdings: ownCladdingCount(paint, exterior),
    ownCladdingRefs: ownCladdingsOnStory(paint, graph.walls, floorId),
    otherFloorIds: floors.map(({ id }) => id).filter((id) => id !== floorId),
  }
}

/** What the inspector knows about a wall or a bay facet that has these surroundings. */
export function outdoorWallOf(wall: WallSceneNode, surroundings: WallSurroundings): OutdoorWall {
  const { floorId, path } = wall
  const { project, faces } = surroundings
  const wallId = rawWallId(wall)
  const lengthMm = pathLength(path)
  const extentOf = (side: 'left' | 'right') => outdoorExtentOf(faces, { wallId, side, lengthMm })
  return {
    floorId,
    extents: { left: extentOf('left'), right: extentOf('right') },
    preferences: preferencesForUnits(project.meta.units),
    story: storyCladdingOf(floorId, surroundings),
  }
}
