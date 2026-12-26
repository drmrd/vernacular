import { planBoundsContain, requiredPlanBounds } from '../geometry/plan-bounds'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { dot, leftPerp, shift, subtract, unit } from '../geometry/vector'
import type { Point, RoomRecord, Wall } from '../model/types'

/** One wall is not a room, so a single face that moves carries no anchor. */
const FEWEST_FACES_THAT_CARRY = 2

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

/** Whether the point lies in the bounding box of the walls, edges included. */
function standAround(walls: readonly Wall[], point: Point): boolean {
  const bounds = requiredPlanBounds(walls.flatMap(({ start, end }) => [start, end]))
  return planBoundsContain(bounds, { min: point, max: point })
}

/**
 * Where the anchor of a record goes when at least two of its faces, and more than half of them,
 * are on walls that made one and the same rigid motion from `before` to `after`, and the anchor
 * lay in the bounding box of these walls before the motion. Undefined otherwise. The faces of a
 * room include those of walls that stand free inside it, so without the box the walls of a closet
 * could carry the anchor of the room around it.
 */
export function carriedAnchor(
  record: RoomRecord,
  before: readonly Wall[],
  after: readonly Wall[],
): Point | undefined {
  const { anchor, boundary } = record
  if (anchor === undefined) return undefined
  const motions = boundary.flatMap(({ wallId }) => {
    const wallBefore = before.find(({ id }) => id === wallId)
    const wallAfter = after.find(({ id }) => id === wallId)
    if (wallBefore === undefined || wallAfter === undefined) return []
    const movedAnchor = pointMovedWithWall(anchor, wallBefore, wallAfter)
    return movedAnchor === undefined ? [] : [{ movedAnchor, wallBefore }]
  })
  return motions.find(({ movedAnchor }) => {
    const sameMotion = motions.filter((other) => pointsCoincide(movedAnchor, other.movedAnchor))
    return (
      sameMotion.length >= FEWEST_FACES_THAT_CARRY &&
      sameMotion.length * 2 > boundary.length &&
      standAround(
        sameMotion.map(({ wallBefore }) => wallBefore),
        anchor,
      )
    )
  })?.movedAnchor
}
