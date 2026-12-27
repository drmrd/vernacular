import { distance } from '../geometry/point'
import { lineIntersection, pointOnSegment } from '../geometry/segment'
import { ANGLE_TOLERANCE_RAD, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftPerp, negate, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'

/**
 * One edge as seen from a junction vertex: its outgoing unit direction from the vertex, its far end,
 * its half-thickness, whether the edge meets the fan with its `a` end, the edge's global `+normal`,
 * and the edge's index into the footprint result. `reach` is how far from the vertex the wall can
 * put a shared corner. `endsFree` marks a piece whose far end meets no other wall.
 */
export interface Spoke {
  edgeIndex: number
  atA: boolean
  out: Point
  far: Point
  half: number
  reach: number
  normal: Point
  endsFree: boolean
}

/**
 * The open ground between a spoke and its counter-clockwise neighbor at a vertex, with the
 * `fan` of all spokes that make the corner there. `incidence` is how many walls count for the rule
 * of a corner of two: those that make the corner, or all at the vertex where an end is tested for
 * being buried.
 */
interface Wedge {
  vertex: Point
  fan: readonly Spoke[]
  incidence: number
  spoke: Spoke
  neighbor: Spoke
}

/** From this many pieces on, one can stick out of the corner of the others. */
const MIN_PIECES_PAST_A_CORNER = 3

/** Only where this many pieces make the corner does a thin wall end on the near face of a thick one. */
const PIECES_AT_A_CORNER = 2

const EIGHTH_TURN_DIVISOR = 4

/** Two walls that turn by less than this meet at a slight bend. */
const SLIGHT_BEND_RAD = Math.PI / EIGHTH_TURN_DIVISOR

/** The corner of each of a wedge's two walls on the side of the wedge. */
export interface WedgeCorners {
  spokeCorner: Point
  neighborCorner: Point
}

/**
 * Resolve a wedge: the shared miter point of its two bordering face lines, or each
 * wall's own corner when the faces are parallel (collinear) or the miter runs past the
 * limit. The miter is the crossing of the counter-clockwise spoke's `+leftPerp` face and the
 * clockwise neighbor's `-leftPerp` face. A thick wall that `staysSquare` keeps its own corner
 * beside a miter, and so does one that a thin wall ends on (`thinWallOnNearFace`).
 */
export function wedgeCorners(wedge: Wedge): WedgeCorners {
  const { vertex, spoke, neighbor } = wedge
  const spokeFace = shift(vertex, leftPerp(spoke.out), spoke.half)
  const neighborFace = shift(vertex, leftPerp(neighbor.out), -neighbor.half)
  const miter = lineIntersection(spokeFace, spoke.out, neighborFace, neighbor.out)
  const shared = sharedMiterPoint(wedge, miter)
  if (shared !== null) {
    const square = { spokeCorner: spokeFace, neighborCorner: neighborFace }
    return (
      thinWallOnNearFace(wedge, square, shared) ?? {
        spokeCorner: staysSquare(wedge, spoke, shared) ? spokeFace : shared,
        neighborCorner: staysSquare(wedge, neighbor, shared) ? neighborFace : shared,
      }
    )
  }
  if (miter !== null && wedge.incidence === PIECES_AT_A_CORNER && isSlightBend(wedge)) {
    return thinWallOnThickEnd(wedge, { spokeCorner: spokeFace, neighborCorner: neighborFace })
  }
  return {
    spokeCorner: cornerOnThinnerWall(wedge, spoke) ?? spokeFace,
    neighborCorner: cornerOnThinnerWall(wedge, neighbor) ?? neighborFace,
  }
}

/**
 * The corners of a wedge at a slight bend where two walls do not share one: the thicker wall keeps
 * its `square` corner, and the face of the thinner one ends on the line of that square end
 * (ADR-0331, decision 4).
 */
function thinWallOnThickEnd(
  { vertex, spoke, neighbor }: Wedge,
  square: WedgeCorners,
): WedgeCorners {
  const onEnd = (onFace: Point, thin: Spoke, thick: Spoke): Point =>
    lineIntersection(onFace, thin.out, vertex, leftPerp(thick.out)) as Point
  return spoke.half < neighbor.half
    ? { ...square, spokeCorner: onEnd(square.spokeCorner, spoke, neighbor) }
    : { ...square, neighborCorner: onEnd(square.neighborCorner, neighbor, spoke) }
}

/**
 * Whether the square end of a wall reaches past the far face of a thinner wall that leaves its end
 * at the angle with `cosine`. A corner that the two share would then cut into the thicker wall
 * (ADR-0320, rule 8). Walls of one thickness never meet this way.
 */
export function endReachesPastThinnerWall(
  thickHalf: number,
  thinHalf: number,
  cosine: number,
): boolean {
  return thickHalf * cosine > thinHalf + LENGTH_TOLERANCE_MM
}

/**
 * The corners of a wedge at a sharp corner of two walls where a `shared` corner would cut into the
 * thicker one: that wall keeps its `square` corner, and the thinner wall ends where its face
 * crosses the near face of the thicker one, as a partition does at a T. Null where more than two
 * walls make the corner, where the shared corner leaves the thicker wall whole, and where a wall
 * with a free end is too short to reach the shared corner.
 */
function thinWallOnNearFace(
  wedge: Wedge,
  square: WedgeCorners,
  shared: Point,
): WedgeCorners | null {
  const { spoke, neighbor } = wedge
  if (wedge.incidence !== PIECES_AT_A_CORNER || isPastShortEnd(wedge, shared)) return null
  const cosine = dot(spoke.out, neighbor.out)
  if (endReachesPastThinnerWall(neighbor.half, spoke.half, cosine)) {
    return { ...square, spokeCorner: onNearFace(wedge, square.spokeCorner, spoke) }
  }
  if (endReachesPastThinnerWall(spoke.half, neighbor.half, cosine)) {
    return { ...square, neighborCorner: onNearFace(wedge, square.neighborCorner, neighbor) }
  }
  return null
}

/**
 * Where the face of `thin` through `onFace` crosses the face of the other wall of the wedge that
 * lies toward `thin`. The two walls are not in line, so the faces cross.
 */
function onNearFace({ vertex, spoke, neighbor }: Wedge, onFace: Point, thin: Spoke): Point {
  const thick = thin === spoke ? neighbor : spoke
  const across = leftPerp(thick.out)
  const nearFace = shift(vertex, across, Math.sign(dot(across, thin.out)) * thick.half)
  return lineIntersection(onFace, thin.out, nearFace, thick.out) as Point
}

/**
 * Whether `wall` ends square although the wedge has a `shared` corner: it is at least as thick as
 * the other, a thinner wall goes on from it, and the other wall leaves back along its side. That
 * corner lies on the face of `wall` past its end, so it would cut the end on a slant that no other
 * wall covers. In a wedge that is not acute the shared corner stays, because a square end would open
 * a notch. It also stays where it lies past the free end of `wall`, a stub too short to reach it.
 */
function staysSquare(wedge: Wedge, wall: Spoke, shared: Point): boolean {
  const { spoke, neighbor } = wedge
  const isAcute = dot(spoke.out, neighbor.out) > ANGLE_TOLERANCE_RAD
  const isAsThick = wall.half >= Math.max(spoke.half, neighbor.half)
  if (!isAcute || !isAsThick || isPastFreeEnd(wall, shared)) return false
  return thinnerWallPast(wedge, wall) !== undefined
}

/**
 * Where `wall` ends in a wedge without a shared corner when a thinner wall goes on from the other
 * wall: on the face of that thinner wall. A square end there would leave a notch open beside the
 * step. Null where no thinner wall goes on, where the crossing lies past the miter limit, and
 * where `wall` is the thicker one of two that both go on thinner.
 */
function cornerOnThinnerWall(wedge: Wedge, wall: Spoke): Point | null {
  const { vertex, spoke, neighbor } = wedge
  const [other, side] = wall === spoke ? [neighbor, 1] : [spoke, -1]
  const thinner = thinnerWallPast(wedge, other)
  if (thinner === undefined) return null
  if (wall.half > other.half && thinnerWallPast(wedge, wall) !== undefined) return null
  const face = shift(vertex, leftPerp(wall.out), side * wall.half)
  const thinnerFace = shift(vertex, leftPerp(thinner.out), side * thinner.half)
  const corner = lineIntersection(face, wall.out, thinnerFace, thinner.out)
  const limit = Math.max(wall.reach, other.reach)
  if (corner === null || distance(vertex, corner) > limit) return null
  return cornerWithinFreeEnds({ ...wedge, spoke: wall, neighbor: thinner }, corner)
}

/** The thinner wall that goes on from `spoke` in a straight line past the junction, if any. */
function thinnerWallPast({ vertex, fan }: Wedge, wall: Spoke): Spoke | undefined {
  return fan.find((other) => other.half < wall.half && isInLine(vertex, wall, other))
}

/**
 * The wedge's shared miter point when it is non-null and within the miter limit, else null.
 * The larger half-thickness sets the limit, so a thin wall reaches the corner of a thick one.
 * At a slight bend that no wall goes on from at its own thickness or more, the smaller one does:
 * a shared corner there would draw the step between the two faces as a long diagonal. Where a
 * thinner wall goes on there, the thick wall ends square and the partition ends on the face of the
 * thinner wall. Where only two walls meet, a corner past the smaller limit is also dropped when it
 * lies past a free end: it would cut the end of the thick wall on a slant beside a thin wall too
 * short to cover it.
 */
function sharedMiterPoint(wedge: Wedge, miter: Point | null): Point | null {
  if (miter === null) return null
  const { vertex, fan, spoke, neighbor } = wedge
  const smallerLimit = Math.min(spoke.reach, neighbor.reach)
  const largerLimit = Math.max(spoke.reach, neighbor.reach)
  const keepsStep = isSlightBend(wedge) && !goesOn(wedge, spoke) && !goesOn(wedge, neighbor)
  const reach = distance(vertex, miter)
  if (reach > (keepsStep ? smallerLimit : largerLimit)) return null
  if (fan.length >= MIN_PIECES_PAST_A_CORNER) return cornerWithinFreeEnds(wedge, miter)
  return reach > smallerLimit && isPastShortEnd(wedge, miter) ? null : miter
}

/**
 * Whether the miter lies farther along the line of a wall with a free end than that wall is long.
 * The two miters of a two-wall junction lie opposite each other, so the distance counts in both
 * directions and both sides of the junction get the same answer.
 */
function isPastShortEnd({ vertex, spoke, neighbor }: Wedge, miter: Point): boolean {
  return [spoke, neighbor].some(
    ({ endsFree, far, out }) =>
      endsFree &&
      Math.abs(dot(subtract(miter, vertex), out)) > distance(vertex, far) + LENGTH_TOLERANCE_MM,
  )
}

/**
 * The miter, or, where it lies past the free end of one of the two walls, the point where the
 * cap of that end meets the face of the other wall. The miter stays where neither cap meets the
 * face of the other wall.
 */
function cornerWithinFreeEnds({ spoke, neighbor }: Wedge, miter: Point): Point {
  return capCorner(spoke, neighbor, miter) ?? capCorner(neighbor, spoke, miter) ?? miter
}

/**
 * Where the cap of `wall` meets the face of `other` when the miter lies past the free end of
 * `wall`. Null where the cap misses that face, also because `other` ends before it gets there: a
 * corner past that end would cut a piece off `other`.
 */
function capCorner(wall: Spoke, other: Spoke, miter: Point): Point | null {
  if (!isPastFreeEnd(wall, miter)) return null
  const onCap = lineIntersection(wall.far, leftPerp(wall.out), miter, other.out)
  if (onCap === null || distance(onCap, wall.far) > wall.half) return null
  return isPastFreeEnd(other, onCap) ? null : onCap
}

/** Whether `point` lies farther out than the free end of `wall`. */
export function isPastFreeEnd({ endsFree, far, out }: Spoke, point: Point): boolean {
  return endsFree && dot(subtract(point, far), out) > LENGTH_TOLERANCE_MM
}

/** Whether the wedge's two walls turn by less than the slight bend; a turn of exactly that joins. */
function isSlightBend({ spoke, neighbor }: Wedge): boolean {
  return turnsSlightly(negate(spoke.out), neighbor.out)
}

/** Whether the unit direction `onward` turns by less than the slight bend from `along`. */
export function turnsSlightly(along: Point, onward: Point): boolean {
  return dot(along, onward) > Math.cos(SLIGHT_BEND_RAD - ANGLE_TOLERANCE_RAD)
}

/** Whether `spoke` goes on in a straight line past the junction, at its own thickness or more. */
function goesOn({ vertex, fan }: Wedge, spoke: Spoke): boolean {
  return fan.some((other) => other.half >= spoke.half && isInLine(vertex, spoke, other))
}

/**
 * Whether `other` leaves the junction opposite to `spoke`. A junction on a wall can lie off its
 * line by the length tolerance, so the same tolerance decides here.
 */
export function isInLine(vertex: Point, spoke: Spoke, other: Spoke): boolean {
  return pointOnSegment(vertex, spoke.far, other.far, LENGTH_TOLERANCE_MM)
}
