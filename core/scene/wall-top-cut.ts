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
import type { RoofPoint } from '../roof/roof-body'
import { raisedCover, type WallCover } from '../roof/wall-cover'
import { longestMiter } from '../topology/wall-footprint'
import { wallGrounds } from '../topology/wall-ground'
import type { WallNetwork } from '../topology/wall-network'
import { effectiveWallThickness } from './construction-profile'
import type { WallSceneNode } from './scene-graph'
import { wallHeight } from './wall-height'
import { rawWallId } from './wall-id'
import { wallTopOver } from './wall-top'

/** A wall node with what the cut reads from its floor, which the node does not carry. */
export interface WallOnFloor {
  node: WallSceneNode
  elevation: number
  /** The thickness of the thickest wall of the floor, which can meet this one at a corner. */
  thickestWall: number
  /** The convex counterclockwise ground that the wall is built on; empty where nothing is built. */
  ground: readonly Point[]
}

/** The wall nodes of a floor, each with what its cut reads from the floor and its wall network. */
export function wallsOnFloor(
  { elevation }: Pick<Floor, 'elevation'>,
  nodes: readonly WallSceneNode[],
  network: WallNetwork,
): WallOnFloor[] {
  const thickestWall = Math.max(0, ...nodes.map((node) => effectiveWallThickness(node)))
  const grounds = wallGrounds(network)
  return nodes.map((node) => ({
    node,
    elevation,
    thickestWall,
    ground: grounds.get(rawWallId(node)) as readonly Point[],
  }))
}

/** The surface that a roof puts over walls, with the elevation of the floor that hosts the roof. */
export interface WallCoverOnFloor {
  elevation: number
  pieces: WallCover
}

/** The rectangle that holds the wall, whatever it meets: as long as the longest miters make it. */
function reachOf({ node, thickestWall }: WallOnFloor): Point[] {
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

/** The convex parts of the ground where a piece of the cover is below the flat height. */
function partsBelow(flatHeight: number, ground: readonly Point[], cover: WallCover): RoofPoint[][] {
  return wallTopOver([...ground], flatHeight, cover).filter((part) =>
    part.some(({ height }) => height < flatHeight),
  )
}

/**
 * Where the roofs cut the top of a wall (ADR-0297): the convex parts of its reach where a roof of
 * its own story or of a story above is below its flat top, at the heights of the roof. A part that
 * cuts nothing from the ground that the wall is built on is left out, as at a corner under an eave.
 * The others stay whole, so the builders work with the same numbers. Undefined where no roof cuts
 * the wall.
 */
export function wallTopCut(
  wall: WallOnFloor,
  covers: readonly WallCoverOnFloor[],
): WallSceneNode['topCut'] {
  const { node, elevation, ground } = wall
  const flatHeight = wallHeight(node)
  const reach = reachOf(wall)
  const reachBounds = requiredPlanBounds(reach)
  const pieces = covers
    .filter((cover) => cover.elevation >= elevation)
    .flatMap((cover) => piecesNear(reachBounds, elevation, cover))
  const cutParts = partsBelow(flatHeight, reach, pieces).filter(
    (part) => partsBelow(flatHeight, ground, [part]).length > 0,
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
 * The roofs that pass over the reach of the wall and go below its flat top anywhere. A roof that
 * only ends against the wall passes over none of its reach. A roof that is here can still end
 * against a part of the wall, so whoever reads one place of the wall asks `passesOver` for it there.
 */
function roofBelowTopOf(
  wall: WallOnFloor,
  covers: readonly WallCoverOnFloor[],
): WallSceneNode['roofBelowTop'] {
  const { node, elevation } = wall
  const flatHeight = wallHeight(node)
  const reach = reachOf(wall)
  const roofs = covers
    .filter((cover) => cover.elevation >= elevation && passesOver(cover.pieces, reach))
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
