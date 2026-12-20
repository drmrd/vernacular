import { expandBays, type FacetWall } from '../bay/bay-expansion'
import { wallPath } from '../geometry/wall-path'
import type { Floor, Wall } from '../model/types'
import type { FloorFields } from './floor-fields'
import type { OpenStretch } from '../topology/open-stretches'
import { bayOfFacet } from './bay-parts'
import type { WallSceneNode } from './scene-graph'

export const WALL_NODE_PREFIX = 'wall:'

export function deriveWallNode(
  floor: FloorFields<'id' | 'defaultCeilingHeight'>,
  wall: Wall | FacetWall,
  openStretches?: readonly OpenStretch[],
): WallSceneNode {
  return {
    id: `${WALL_NODE_PREFIX}${wall.id}`,
    kind: 'wall',
    element: bayOfFacet(wall) ?? { kind: 'wall', id: wall.id },
    floorId: floor.id,
    path: wallPath(wall),
    thickness: wall.thickness,
    height: floor.defaultCeilingHeight,
    ...(wall.constructionProfile === undefined
      ? {}
      : { constructionProfile: wall.constructionProfile }),
    ...(openStretches !== undefined && { openStretches }),
    ...('hostWallId' in wall && { hostWallId: wall.hostWallId }),
  }
}

/** The node of a drawn wall or of a facet of a bay, with the open stretches that the bays give it. */
export type WallNodeDeriver = (
  floor: Floor,
  wall: Wall | FacetWall,
  openStretches?: readonly OpenStretch[],
) => WallSceneNode

/** The nodes of the drawn walls of a floor and then of the facets of its bays. */
export function deriveWallNodesForFloor(
  floor: Floor,
  wallNodeOf: WallNodeDeriver = deriveWallNode,
): WallSceneNode[] {
  const { walls: facets, openStretches } = expandBays(floor)
  return [...floor.walls, ...facets].map((wall) =>
    wallNodeOf(floor, wall, openStretches.get(wall.id)),
  )
}
