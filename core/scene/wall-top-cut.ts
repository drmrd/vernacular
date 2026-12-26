import { midpoint } from '../geometry/point'
import { rectangleOutline } from '../geometry/turned-outlines'
import { pathEnd, pathLength, pathStart, tangentAlong } from '../geometry/wall-path'
import type { Point } from '../model/types'
import { atHeight } from '../roof/roof-body'
import type { WallCover } from '../roof/wall-cover'
import { MITER_LIMIT } from '../topology/wall-footprint'
import { effectiveWallThickness } from './construction-profile'
import type { WallSceneNode } from './scene-graph'
import { wallHeight } from './wall-height'
import { wallTopOver } from './wall-top'

/** A wall node with the elevation of its floor, which the node does not carry. */
export interface WallOnFloor {
  node: WallSceneNode
  elevation: number
}

/** The surface that a roof puts over walls, with the elevation of the floor that hosts the roof. */
export interface WallCoverOnFloor {
  elevation: number
  pieces: WallCover
}

/** The ground that the wall can stand on: its rectangle, as long as the longest miters make it. */
function groundUnder(node: WallSceneNode): Point[] {
  const { path } = node
  const across = effectiveWallThickness(node)
  const longestMiter = (MITER_LIMIT * across) / 2
  return rectangleOutline(midpoint(pathStart(path), pathEnd(path)), tangentAlong(path, 0), {
    along: pathLength(path) + 2 * longestMiter,
    across,
  })
}

/** The pieces of the cover with their heights above a floor at the elevation. */
function piecesAbove(elevation: number, cover: WallCoverOnFloor): WallCover {
  const rise = cover.elevation - elevation
  return cover.pieces.map((piece) => piece.map((corner) => atHeight(corner, corner.height + rise)))
}

/**
 * Where the roofs cut the top of a wall (ADR-0297): the convex parts of the ground under it where a
 * roof of its own story or of a story above is below its flat top, at the heights of the roof.
 * Undefined where no roof cuts it.
 */
export function wallTopCut(
  { node, elevation }: WallOnFloor,
  covers: readonly WallCoverOnFloor[],
): WallSceneNode['topCut'] {
  const flatHeight = wallHeight(node)
  const pieces = covers
    .filter((cover) => cover.elevation >= elevation)
    .flatMap((cover) => piecesAbove(elevation, cover))
  const cutParts = wallTopOver(groundUnder(node), flatHeight, pieces).filter((part) =>
    part.some(({ height }) => height < flatHeight),
  )
  return cutParts.length === 0 ? undefined : cutParts
}
