import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { dot, leftPerp, shift, subtract, unit } from '../geometry/vector'
import type { Point, RoomRecord, Wall } from '../model/types'

/** One wall is not a room, so a single face that moves carries no anchor. */
const FEWEST_FACES_THAT_CARRY = 2

const HALF = 0.5

/** Where `point` goes when it moves with the wall. Undefined when the wall stayed or changed its length. */
function pointMovedWithWall(point: Point, before: Wall, after: Wall): Point | undefined {
  const stayed = pointsCoincide(before.start, after.start) && pointsCoincide(before.end, after.end)
  const lengthChange = distance(after.start, after.end) - distance(before.start, before.end)
  if (stayed || Math.abs(lengthChange) > LENGTH_TOLERANCE_MM) return undefined
  const alongBefore = unit(subtract(before.end, before.start))
  const alongAfter = unit(subtract(after.end, after.start))
  const fromStart = subtract(point, before.start)
  const besideStart = shift(after.start, alongAfter, dot(fromStart, alongBefore))
  return shift(besideStart, leftPerp(alongAfter), dot(fromStart, leftPerp(alongBefore)))
}

/**
 * Where the anchor of a record goes when at least two of its faces, and more than half of them,
 * are on walls that made one and the same rigid motion from `before` to `after`. Undefined when
 * they did not.
 */
export function carriedAnchor(
  record: RoomRecord,
  before: readonly Wall[],
  after: readonly Wall[],
): Point | undefined {
  const { anchor, boundary } = record
  if (anchor === undefined) return undefined
  const movedAnchors = boundary.flatMap(({ wallId }) => {
    const wallBefore = before.find(({ id }) => id === wallId)
    const wallAfter = after.find(({ id }) => id === wallId)
    if (wallBefore === undefined || wallAfter === undefined) return []
    return pointMovedWithWall(anchor, wallBefore, wallAfter) ?? []
  })
  return movedAnchors.find((moved) => {
    const faceCount = movedAnchors.filter((other) => pointsCoincide(moved, other)).length
    return faceCount >= FEWEST_FACES_THAT_CARRY && faceCount > boundary.length * HALF
  })
}
