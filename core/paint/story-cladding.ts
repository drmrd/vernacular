import { surfaceKey, type SurfaceRef } from '../model/paint'
import type { Project } from '../model/types'
import type { WallSceneNode } from '../scene/scene-graph'
import type { StoryExterior } from '../scene/story-exterior'
import { rawWallId } from '../scene/wall-id'
import { exteriorRegionRef } from './outdoor-face-surfaces'

function hasEntry(paint: Project['paint'], surface: SurfaceRef): boolean {
  return paint?.[surfaceKey(surface)] !== undefined
}

/** How many walls and bay facets have their own cladding on a side that is outdoors now. */
export function ownCladdingCount(paint: Project['paint'], story: StoryExterior): number {
  const cladFaces = story.outdoorFaces.filter(({ wallId, side }) =>
    hasEntry(paint, exteriorRegionRef(wallId, side)),
  )
  return new Set(cladFaces.map(({ wallId }) => wallId)).size
}

/** Whether the story, one of its walls or facets outdoors, or a gable of its roofs has a cladding. */
export function storyHasCladding(paint: Project['paint'], story: StoryExterior): boolean {
  return (
    hasEntry(paint, { kind: 'story-exterior', floorId: story.floorId }) ||
    ownCladdingCount(paint, story) > 0 ||
    story.gableWalls.some(({ outside }) => hasEntry(paint, outside))
  )
}

/** The own claddings of every wall and facet of the story, on both sides, drawn or not. */
export function ownCladdingsOnStory(
  paint: Project['paint'],
  walls: readonly WallSceneNode[],
  floorId: string,
): readonly SurfaceRef[] {
  return walls
    .filter((wall) => wall.floorId === floorId)
    .flatMap((wall) => [
      exteriorRegionRef(rawWallId(wall), 'left'),
      exteriorRegionRef(rawWallId(wall), 'right'),
    ])
    .filter((surface) => hasEntry(paint, surface))
}
