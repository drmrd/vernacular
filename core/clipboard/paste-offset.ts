import { translatePoint } from '../geometry/point'
import { pointsCoincide } from '../geometry/tolerance'
import { subtract } from '../geometry/vector'
import { wallPath } from '../geometry/wall-path'
import type { Floor, Point } from '../model/types'
import type { ClipboardSnapshot } from './clipboard'

interface TwoEnds {
  readonly start: Point
  readonly end: Point
}

/** Whether `copied`, moved by `offset`, has the same two ends as `stored`, in either order. */
function landsOn(copied: TwoEnds, stored: TwoEnds, offset: Point): boolean {
  const movesTo = (from: Point, to: Point): boolean => pointsCoincide(subtract(to, from), offset)
  return (
    (movesTo(copied.start, stored.start) && movesTo(copied.end, stored.end)) ||
    (movesTo(copied.start, stored.end) && movesTo(copied.end, stored.start))
  )
}

function anyLandsOn(
  copied: readonly TwoEnds[],
  stored: readonly TwoEnds[],
  offset: Point,
): boolean {
  return copied.some((element) => stored.some((other) => landsOn(element, other, offset)))
}

/**
 * The first multiple of `step` that puts no copied wall on a wall of the floor, and no copied
 * dimension on a dimension of the floor. The search ends, because each stored element rules out at
 * most one multiple for each copied one.
 */
export function freePasteOffset(snapshot: ClipboardSnapshot, floor: Floor, step: Point): Point {
  const copiedWalls = snapshot.walls.map(wallPath)
  const storedWalls = floor.walls.map(wallPath)
  const isTaken = (offset: Point): boolean =>
    anyLandsOn(copiedWalls, storedWalls, offset) ||
    anyLandsOn(snapshot.dimensions, floor.dimensions, offset)
  let offset = step
  while (isTaken(offset)) {
    offset = translatePoint(offset, step)
  }
  return offset
}
