import { dot } from '../geometry/vector'
import { tangentAlong, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import { clampOpeningMove, type HostedSpan } from '../model/opening-overlap'
import type { Point } from '../model/types'
import { type BayFloor, drawnBays, drawnOpenings, slidOntoHostWall } from './bay-placement'
import { junctionsOnHostWall } from './bay-span'

/** The places where other walls meet the host wall of the bay, as spans of no width. */
function junctionSpans(bay: Bay, floor: BayFloor): HostedSpan[] {
  const { hostWallId } = bay
  return junctionsOnHostWall(bay, floor.walls).map((position) => ({
    id: '',
    hostWallId,
    position,
    width: 0,
  }))
}

/**
 * The bay moved from the place where it is drawn by the part of `delta` that runs along its host
 * wall. It stops clear of the wall ends, flush with a wall that meets its host wall, and flush with
 * an opening or another bay where those are drawn. The same bay when it has no host wall or does
 * not move.
 */
export function slidAlongHostWall(bay: Bay, floor: BayFloor, delta: Point): Bay {
  const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
  if (hostWall === undefined) return bay
  const drawn = slidOntoHostWall(bay, floor)
  const target = drawn.position + dot(delta, tangentAlong(wallPath(hostWall), drawn.position))
  const openings = [...drawnOpenings(hostWall, floor.openings), ...junctionSpans(bay, floor)]
  const position = clampOpeningMove(drawn, target, openings, drawnBays(floor))
  const slid = slidOntoHostWall({ ...drawn, position }, floor)
  return slid.position === drawn.position ? bay : slid
}
