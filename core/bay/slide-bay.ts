import { dot } from '../geometry/vector'
import { tangentAlong, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import { clampOpeningMove } from '../model/opening-overlap'
import type { Point } from '../model/types'
import { type BayFloor, drawnBays, drawnOpenings, slidOntoHostWall } from './bay-placement'

/**
 * The bay moved from the place where it is drawn by the part of `delta` that runs along its host
 * wall. It stops clear of the wall ends, and flush with an opening or another bay where those are
 * drawn. The same bay when it has no host wall or does not move.
 */
export function slidAlongHostWall(bay: Bay, floor: BayFloor, delta: Point): Bay {
  const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
  if (hostWall === undefined) return bay
  const drawn = slidOntoHostWall(bay, floor)
  const target = drawn.position + dot(delta, tangentAlong(wallPath(hostWall), drawn.position))
  const openings = drawnOpenings(hostWall, floor.openings)
  const position = clampOpeningMove(drawn, target, openings, drawnBays(floor))
  const slid = slidOntoHostWall({ ...drawn, position }, floor)
  return slid.position === drawn.position ? bay : slid
}
