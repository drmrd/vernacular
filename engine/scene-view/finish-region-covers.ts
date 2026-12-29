import {
  wallFaceCovers,
  wallHeight,
  type OutlineWallFace,
  type SurfaceRef,
  type WallFaceCovers,
  type WallSceneNode,
} from '../../core'
import { regionAtLowestEdge } from '../scene/region-wall-sections'
import type { FloorBuildContext } from './element-builder'

function deriveCovers(context: FloorBuildContext): readonly WallFaceCovers[] {
  const { planGeometry, finishRegions, paint } = context
  if (planGeometry === undefined) return []
  const wallTopMm = Math.max(...context.nodesOf<WallSceneNode>('wall').map(wallHeight))
  return wallFaceCovers({ geometry: planGeometry, wallTopMm, regions: finishRegions, paint })
}

/** The covers of a floor, found once for each build of it, which has one context. */
const coversByContext = new WeakMap<FloorBuildContext, readonly WallFaceCovers[]>()

/** What the finish regions of a floor cover on its walls. */
export function finishRegionCoversOf(context: FloorBuildContext): readonly WallFaceCovers[] {
  const covers = coversByContext.get(context) ?? deriveCovers(context)
  coversByContext.set(context, covers)
  return covers
}

/** The finish region at the lowest edge of a wall face, which the edge between stories goes on. */
export function regionBelowFace(
  face: OutlineWallFace,
  context: FloorBuildContext,
): SurfaceRef | undefined {
  const walls = context.nodesOf<WallSceneNode>('wall')
  return regionAtLowestEdge(face, walls, finishRegionCoversOf(context))
}
