import { nodesOf } from './nodes-of'
import type { OutdoorFace } from './outdoor-faces'
import { outdoorFacesOfStory } from './outdoor-faces-of-story'
import type { GableWallNode } from './roof-gable-walls'
import { roofKind } from './roof-kind'
import type { SceneGraph } from './scene-graph'

export interface StoryExterior {
  readonly floorId: string
  readonly outdoorFaces: readonly OutdoorFace[]
  /** The gable walls of a porch roof are left out, because they take a color only. */
  readonly gableWalls: readonly GableWallNode[]
}

/** The gable walls of the roofs of one story. */
export function gableWallsOfStory(
  graph: Pick<SceneGraph, 'elements'>,
  floorId: string,
): readonly GableWallNode[] {
  return nodesOf(graph, roofKind)
    .filter((roof) => roof.floorId === floorId)
    .flatMap((roof) => roof.gableWalls)
}

/** The outside of one story of the graph: its outdoor faces, and the gable walls of its roofs. */
export function storyExteriorOf(
  graph: Pick<SceneGraph, 'planGeometry' | 'elements'>,
  floorId: string,
): StoryExterior {
  return {
    floorId,
    outdoorFaces: outdoorFacesOfStory(graph, floorId),
    gableWalls: gableWallsOfStory(graph, floorId),
  }
}
