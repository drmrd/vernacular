import {
  ceilingCovers,
  wallFaceCovers,
  wallHeight,
  type CeilingCovers,
  type OutlineWallFace,
  type RoomSceneNode,
  type SurfaceRef,
  type WallFaceCovers,
  type WallSceneNode,
} from '../../core'
import { regionAtLowestEdge } from '../scene/region-wall-sections'
import type { FloorBuildContext } from './element-builder'

/** What the finish regions of a floor cover on its walls and on its ceilings. */
interface FloorCovers {
  readonly walls: readonly WallFaceCovers[]
  readonly ceilings: readonly CeilingCovers[]
}

function deriveCovers(context: FloorBuildContext): FloorCovers {
  const { planGeometry, finishRegions, paint } = context
  if (planGeometry === undefined) return { walls: [], ceilings: [] }
  const wallTopMm = Math.max(...context.nodesOf<WallSceneNode>('wall').map(wallHeight))
  const input = { geometry: planGeometry, wallTopMm, regions: finishRegions, paint }
  return { walls: wallFaceCovers(input), ceilings: ceilingCovers(input) }
}

/** The covers of a floor, found once for each build of it, which has one context. */
const coversByContext = new WeakMap<FloorBuildContext, FloorCovers>()

function floorCoversOf(context: FloorBuildContext): FloorCovers {
  const covers = coversByContext.get(context) ?? deriveCovers(context)
  coversByContext.set(context, covers)
  return covers
}

/** What the finish regions of a floor cover on its walls. */
export function finishRegionCoversOf(context: FloorBuildContext): readonly WallFaceCovers[] {
  return floorCoversOf(context).walls
}

/** What the finish regions cover of the ceiling of a room, topmost first, if any. */
export function ceilingCoversOf(
  { id }: RoomSceneNode,
  context: FloorBuildContext,
): CeilingCovers['covers'] | undefined {
  return floorCoversOf(context).ceilings.find(({ roomId }) => roomId === id)?.covers
}

/** The finish region at the lowest edge of a wall face, which the edge between stories goes on. */
export function regionBelowFace(
  face: OutlineWallFace,
  context: FloorBuildContext,
): SurfaceRef | undefined {
  const walls = context.nodesOf<WallSceneNode>('wall')
  return regionAtLowestEdge(face, walls, finishRegionCoversOf(context))
}
