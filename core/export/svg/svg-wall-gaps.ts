import { dot, shift, subtract } from '../../geometry/vector'
import type { WallFaceGap } from '../../geometry/wall-face'
import { pathStart, tangentAlong } from '../../geometry/wall-path'
import type { WallPath } from '../../geometry/wall-path'
import type { Point } from '../../model/types'
import { BAY_KIND_ID } from '../../scene/bay-node-id'
import type { OpeningSceneNode, WallSceneNode } from '../../scene/scene-graph'
import { rawWallId } from '../../scene/wall-id'
import { overlappingEndpoints } from '../../topology/overlapping-endpoints'

/** A wall node together with the centerline path built from it. */
export interface PathedWall {
  node: WallSceneNode
  path: WallPath
}

/** The opening's two jamb points on the host wall centerline, near jamb first. */
export function openingJambPoints(opening: OpeningSceneNode): [Point, Point] {
  const halfWidth = opening.width / 2
  return [
    shift(opening.center, opening.along, -halfWidth),
    shift(opening.center, opening.along, halfWidth),
  ]
}

/**
 * Whether the opening cuts the wall: it is one of the wall's own, or it stands on the wall's line
 * and either of the two is part of a bay. The sides of a bay can lie along another wall, which is
 * stroked too and would close the opening.
 */
function cutsWall(opening: OpeningSceneNode, { node, path }: PathedWall): boolean {
  if (opening.hostWallId === rawWallId(node)) return true
  if (opening.floorId !== node.floorId) return false
  if (![opening, node].some(({ element }) => element.kind === BAY_KIND_ID)) return false
  const [start, end] = openingJambPoints(opening)
  return overlappingEndpoints(path, { start, end }) !== undefined
}

/** The clear spans the openings and open stretches of `wall` cut out of it, as distances from its start. */
export function wallOpeningGaps(
  wall: PathedWall,
  openings: readonly OpeningSceneNode[],
): WallFaceGap[] {
  const { node, path } = wall
  const start = pathStart(path)
  const axis = tangentAlong(path, 0)
  const openingGaps = openings
    .filter((opening) => cutsWall(opening, wall))
    .map((opening) => wallOpeningGap(start, axis, opening))
  return [...openingGaps, ...(node.openStretches ?? [])]
}

/** One opening's clear span on `wall`'s axis. The wall that hosts the opening can run the other way. */
function wallOpeningGap(start: Point, axis: Point, opening: OpeningSceneNode): WallFaceGap {
  const jambs = openingJambPoints(opening).map((jamb) => dot(subtract(jamb, start), axis))
  return { from: Math.min(...jambs), to: Math.max(...jambs) }
}
