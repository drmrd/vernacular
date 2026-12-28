import {
  planBoundsOf,
  planBoundsOverlap,
  requiredPlanBounds,
  type PlanBounds,
} from '../geometry/plan-bounds'
import { clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { midpoint } from '../geometry/point'
import { rectangleOutline } from '../geometry/turned-outlines'
import { pathEnd, pathLength, pathStart, tangentAlong } from '../geometry/wall-path'
import type { Floor, Point } from '../model/types'
import { raisedCover, type WallCover } from '../roof/wall-cover'
import { longestMiter } from '../topology/wall-footprint'
import { effectiveWallThickness } from './construction-profile'
import type { WallSceneNode } from './scene-graph'
import { wallHeight } from './wall-height'
import { wallTopOver } from './wall-top'

/** A wall node with what the cut reads from its floor, which the node does not carry. */
export interface WallOnFloor {
  node: WallSceneNode
  elevation: number
  /** The thickness of the thickest wall of the floor, which can meet this one at a corner. */
  thickestWall: number
}

/** The wall nodes of a floor, each with what its cut reads from the floor. */
export function wallsOnFloor(
  { elevation }: Pick<Floor, 'elevation'>,
  nodes: readonly WallSceneNode[],
): WallOnFloor[] {
  const thickestWall = Math.max(0, ...nodes.map((node) => effectiveWallThickness(node)))
  return nodes.map((node) => ({ node, elevation, thickestWall }))
}

/** The surface that a roof puts over walls, with the elevation of the floor that hosts the roof. */
export interface WallCoverOnFloor {
  elevation: number
  pieces: WallCover
}

/** The ground that the wall can stand on: its rectangle, as long as the longest miters make it. */
function groundUnder({ node, thickestWall }: WallOnFloor): Point[] {
  const { path } = node
  const across = effectiveWallThickness(node)
  return rectangleOutline(midpoint(pathStart(path), pathEnd(path)), tangentAlong(path, 0), {
    along: pathLength(path) + 2 * longestMiter(thickestWall),
    across,
  })
}

/**
 * The pieces of the cover whose bounds overlap the bounds of the ground, with their heights above a
 * floor at the elevation. A wall has few of the pieces near it, and `wallTopOver` does its work for
 * each piece that it gets.
 */
function piecesNear(ground: PlanBounds, elevation: number, cover: WallCoverOnFloor): WallCover {
  const near = cover.pieces.filter((piece) => {
    const bounds = planBoundsOf(piece)
    return bounds !== null && planBoundsOverlap(bounds, ground)
  })
  return raisedCover(near, cover.elevation - elevation)
}

/**
 * Where the roofs cut the top of a wall (ADR-0297): the convex parts of the ground under it where a
 * roof of its own story or of a story above is below its flat top, at the heights of the roof.
 * Undefined where no roof cuts it.
 */
export function wallTopCut(
  wall: WallOnFloor,
  covers: readonly WallCoverOnFloor[],
): WallSceneNode['topCut'] {
  const { node, elevation } = wall
  const flatHeight = wallHeight(node)
  const ground = groundUnder(wall)
  const groundBounds = requiredPlanBounds(ground)
  const pieces = covers
    .filter((cover) => cover.elevation >= elevation)
    .flatMap((cover) => piecesNear(groundBounds, elevation, cover))
  const cutParts = wallTopOver(ground, flatHeight, pieces).filter((part) =>
    part.some(({ height }) => height < flatHeight),
  )
  return cutParts.length === 0 ? undefined : cutParts
}

/**
 * Whether the cover lies over a part of the convex counterclockwise ground, and does not only meet
 * it from outside.
 */
export function passesOver(cover: WallCover, ground: readonly Point[]): boolean {
  const insideGround = insideHalfPlanes(ground)
  return cover.some((piece) => clipToHalfPlanes(piece, insideGround).length > 0)
}

/**
 * The roofs that pass over the ground of the wall and go below its flat top anywhere. A roof that
 * only ends against the wall passes over none of its ground. A roof that is here can still end
 * against a part of the wall, so whoever reads one place of the wall asks `passesOver` for it there.
 */
function roofBelowTopOf(
  wall: WallOnFloor,
  covers: readonly WallCoverOnFloor[],
): WallSceneNode['roofBelowTop'] {
  const { node, elevation } = wall
  const flatHeight = wallHeight(node)
  const ground = groundUnder(wall)
  const roofs = covers
    .filter((cover) => cover.elevation >= elevation && passesOver(cover.pieces, ground))
    .map((cover) => raisedCover(cover.pieces, cover.elevation - elevation))
    .filter((roof) => roof.flat().some(({ height }) => height < flatHeight))
  return roofs.length === 0 ? undefined : roofs
}

/**
 * The wall node with its `topCut` and its `roofBelowTop`. A wall that no roof goes below comes back
 * as the same object; no roof cuts it either.
 */
export function cutWallNode(wall: WallOnFloor, covers: readonly WallCoverOnFloor[]): WallSceneNode {
  const roofBelowTop = roofBelowTopOf(wall, covers)
  if (roofBelowTop === undefined) return wall.node
  const topCut = wallTopCut(wall, covers)
  return { ...wall.node, roofBelowTop, ...(topCut && { topCut }) }
}
