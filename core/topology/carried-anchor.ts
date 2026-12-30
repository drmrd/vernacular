import {
  expandBounds,
  planBoundsContain,
  planBoundsOf,
  requiredPlanBounds,
  type PlanBounds,
} from '../geometry/plan-bounds'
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

function endPointsOf(walls: readonly Wall[]): Point[] {
  return walls.flatMap(({ start, end }) => [start, end])
}

/** Whether the point lies in the bounding box of the walls, edges included. */
function standAround(walls: readonly Wall[], point: Point): boolean {
  return planBoundsContain(requiredPlanBounds(endPointsOf(walls)), { min: point, max: point })
}

function containsWithinTolerance(outer: PlanBounds, inner: PlanBounds): boolean {
  return planBoundsContain(expandBounds(outer, LENGTH_TOLERANCE_MM), inner)
}

/** Whether the bounding box of the other walls contains that of the walls and is not the same box. */
function standInside(walls: readonly Wall[], others: readonly Wall[]): boolean {
  const othersBounds = planBoundsOf(endPointsOf(others))
  if (othersBounds === null) return false
  const bounds = requiredPlanBounds(endPointsOf(walls))
  return (
    containsWithinTolerance(othersBounds, bounds) && !containsWithinTolerance(bounds, othersBounds)
  )
}

/**
 * Where the anchor of a record goes when at least two of its faces, and more than half of them,
 * are on walls that made one and the same rigid motion from `before` to `after`, and the anchor
 * lay in the bounding box of these walls before the motion. Undefined otherwise. The faces of a
 * room include those of walls that stand free inside it, so without the box the walls of a closet
 * could carry the anchor of the room around it. The box of an L-shaped closet also covers ground
 * outside the closet, so walls whose box lies inside a larger box of the other walls of the record
 * carry nothing. Two equal boxes still carry: a room passes exactly over its own copy.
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
  const recordWalls = before.filter(({ id }) => boundary.some(({ wallId }) => wallId === id))
  return motions.find(({ movedAnchor }) => {
    const sameMotion = motions.filter((other) => pointsCoincide(movedAnchor, other.movedAnchor))
    const movedWalls = sameMotion.map(({ wallBefore }) => wallBefore)
    const otherWalls = recordWalls.filter((wall) => !movedWalls.includes(wall))
    return (
      sameMotion.length >= FEWEST_FACES_THAT_CARRY &&
      sameMotion.length * 2 > boundary.length &&
      standAround(movedWalls, anchor) &&
      !standInside(movedWalls, otherWalls)
    )
  })?.movedAnchor
}
