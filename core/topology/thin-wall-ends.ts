import { distance } from '../geometry/point'
import { lineIntersection, pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { dot, leftPerp, leftTurn, shift, subtract } from '../geometry/vector'
import type { Point } from '../model/types'

import {
  isInLine,
  isPastFreeEnd,
  type Spoke,
  type WedgeCorners,
  wedgeCorners,
} from './junction-wedges'

/** The end of a wall at a junction: its corners on the two sides, seen from the junction outward. */
export interface WallEnd {
  readonly spoke: Spoke
  readonly ccwCorner: Point
  readonly cwCorner: Point
}

/** How the walls at one junction end (ADR-0331, decisions 1 to 3). */
export interface JunctionEnds {
  /** The walls that make the corner, counterclockwise. */
  readonly corner: readonly WallEnd[]
  /** The thinner walls that end on the faces of the corner or of a wall beside them. */
  readonly onFaces: readonly WallEnd[]
  /** The rings between a face and the points that the walls side by side on it share. */
  readonly faceFills: readonly Point[][]
}

/** The standing walls at a junction, counterclockwise. */
export interface JunctionWalls {
  readonly vertex: Point
  readonly fan: readonly Spoke[]
}

/** From this many walls on, one can end on a face beside the corner of the others. */
const MIN_WALLS_PAST_A_CORNER = 3

export function junctionEnds(walls: JunctionWalls): JunctionEnds {
  const corner = cornerWalls(walls)
  const ends = cornerEnds({ ...walls, fan: corner })
  if (corner.length === walls.fan.length) return { corner: ends, onFaces: [], faceFills: [] }
  return { corner: ends, ...endsOnFaces(walls, corner) }
}

/** The ends of walls that all take part in the corner. */
export function cornerEnds({ vertex, fan }: JunctionWalls, incidence = fan.length): WallEnd[] {
  const wedges = fan.map((spoke, index) => {
    const neighbor = fan[(index + 1) % fan.length] as Spoke
    return wedgeCorners({ vertex, fan, incidence, spoke, neighbor })
  })
  return fan.map((spoke, index) => ({
    spoke,
    ccwCorner: (wedges[index] as WedgeCorners).spokeCorner,
    cwCorner: (wedges.at(index - 1) as WedgeCorners).neighborCorner,
  }))
}

/**
 * The walls that make the corner. The thickest ones start it, and each thinner one joins unless it
 * ends on a face there. A wall that joins can move a corner point, so the others are tested again
 * until none joins. Walls of one thickness are tested against the same corner, so the order in which
 * they were drawn does not count.
 */
function cornerWalls(walls: JunctionWalls): readonly Spoke[] {
  const { fan } = walls
  const halves = [...new Set(fan.map(({ half }) => half))].sort((one, other) => other - one)
  if (fan.length < MIN_WALLS_PAST_A_CORNER || halves.length === 1) return fan
  let corner = fan.filter(({ half }) => half === halves[0])
  let before: number
  do {
    before = corner.length
    for (const half of halves) corner = withWallsThatJoin(walls, corner, half)
  } while (corner.length > before)
  return corner
}

/** The corner with each wall of one half thickness that does not end on a face of it. */
function withWallsThatJoin(walls: JunctionWalls, corner: readonly Spoke[], half: number): Spoke[] {
  return walls.fan.filter(
    (wall) =>
      corner.includes(wall) || (wall.half === half && endOnFaces(walls, corner, wall) === null),
  )
}

/** One side of the corner that a thinner wall can meet, from a corner point on. */
interface CornerSide {
  readonly from: Point
  readonly to: Point
}

/** The face of a wall of the corner, from its corner point to its far end. */
interface LongFace extends CornerSide {
  readonly wall: Spoke
}

/** Where a face line of a thinner wall ends on a long face. */
interface FaceHit {
  readonly point: Point
  readonly face: LongFace
}

/**
 * The end of `wall` on the faces of the `corner`. Null where the wall takes part in the corner:
 * where it does not reach the faces of thicker walls with both sides, and where a wall no thicker
 * goes on from it in line, so that the two stay one run.
 */
function endOnFaces(walls: JunctionWalls, corner: readonly Spoke[], wall: Spoke): WallEnd | null {
  const { vertex, fan } = walls
  const faces = facesBeside(walls, corner, wall)
  const [ccw, cw] = [wall.half, -wall.half].map((offset) =>
    firstHit(faces, wall, shift(vertex, leftPerp(wall.out), offset)),
  ) as [FaceHit | null, FaceHit | null]
  if (ccw === null || cw === null) return null
  if (fan.some((other) => other.half <= wall.half && isInLine(vertex, wall, other))) return null
  const isOnFaces =
    ccw.face === cw.face
      ? !isFaceOfThinnerRun(vertex, faces, ccw.face)
      : isAcrossCorner(faces, wall, [ccw, cw])
  return isOnFaces ? { spoke: wall, ccwCorner: ccw.point, cwCorner: cw.point } : null
}

/** The faces toward `wall` of its clockwise and its counterclockwise neighbor in the corner. */
function facesBeside(
  { vertex, fan }: JunctionWalls,
  corner: readonly Spoke[],
  wall: Spoke,
): [LongFace, LongFace] {
  const place = fan.indexOf(wall)
  const onward = [...fan.slice(place), ...fan.slice(0, place)].filter((other) =>
    corner.includes(other),
  )
  const [spoke, neighbor] = [onward.at(-1), onward[0]] as [Spoke, Spoke]
  const { spokeCorner, neighborCorner } = wedgeCorners({
    vertex,
    fan: corner,
    incidence: corner.length,
    spoke,
    neighbor,
  })
  const farCorner = ({ far, out }: Spoke, offset: number): Point =>
    shift(far, leftPerp(out), offset)
  return [
    { wall: spoke, from: spokeCorner, to: farCorner(spoke, spoke.half) },
    { wall: neighbor, from: neighborCorner, to: farCorner(neighbor, -neighbor.half) },
  ]
}

/**
 * Where the face line of `wall` through `onLine`, followed in from its far end, first meets the
 * corner. Null where that is not on the face of a thicker wall past its corner point, and where a
 * wall with a free end is too short to reach it.
 */
function firstHit(faces: [LongFace, LongFace], wall: Spoke, onLine: Point): FaceHit | null {
  const step: CornerSide = { from: faces[0].from, to: faces[1].from }
  const [first] = [...faces, step]
    .map((side) => ({ side, point: crossingOn(side, wall, onLine) }))
    .filter((hit): hit is { side: CornerSide; point: Point } => hit.point !== null)
    .sort((one, other) => dot(subtract(other.point, one.point), wall.out))
  const face = faces.find((side) => side === first?.side)
  if (first === undefined || face === undefined) return null
  const isPastCorner = distance(first.point, face.from) > LENGTH_TOLERANCE_MM
  const isEnd = isPastCorner && face.wall.half > wall.half && !isPastFreeEnd(wall, first.point)
  return isEnd ? { face, point: first.point } : null
}

/** Where the line of `wall` through `onLine` crosses one side of the corner, or null. */
function crossingOn({ from, to }: CornerSide, wall: Spoke, onLine: Point): Point | null {
  const crossing = lineIntersection(onLine, wall.out, from, subtract(to, from))
  if (crossing === null) return null
  return pointOnSegment(crossing, from, to, LENGTH_TOLERANCE_MM) ? crossing : null
}

/**
 * Whether the two walls of the corner are one straight run and `face` is not on the thicker of
 * them. A wall that ends there is the stem of a T and takes part in the corner.
 */
function isFaceOfThinnerRun(
  vertex: Point,
  [{ wall: one }, { wall: other }]: [LongFace, LongFace],
  face: LongFace,
): boolean {
  return isInLine(vertex, one, other) && face.wall.half === Math.min(one.half, other.half)
}

/** Whether the point that the two faces share lies farther out along `wall` than both hits. */
function isAcrossCorner(
  [one, other]: [LongFace, LongFace],
  wall: Spoke,
  hits: readonly FaceHit[],
): boolean {
  return (
    pointsCoincide(one.from, other.from) &&
    hits.every(({ point }) => dot(subtract(one.from, point), wall.out) > 0)
  )
}

/**
 * The ends of the walls outside the corner. Walls side by side that overlap on a face share the
 * point where their near faces cross, and a fill closes what is left between those points and the
 * face. The fill starts and ends at the outermost corners there, because the outer corner of a thin
 * wall can lie inside the end of a thicker one beside it.
 */
function endsOnFaces(
  walls: JunctionWalls,
  corner: readonly Spoke[],
): Pick<JunctionEnds, 'onFaces' | 'faceFills'> {
  const { vertex, fan } = walls
  const start = fan.indexOf(corner[0] as Spoke)
  const { ends, insideNeighbors } = withoutWallsInsideNeighbors({
    ends: [...fan.slice(start), ...fan.slice(0, start)].map((wall) =>
      corner.includes(wall) ? null : endOnFaces(walls, corner, wall),
    ),
    insideNeighbors: [],
  })
  const shared = ends.map((end, index) => sharedPoint(end, ends[index + 1] ?? null))
  const onFaces = ends.flatMap((end, index) =>
    end === null
      ? []
      : {
          ...end,
          ccwCorner: shared[index] ?? end.ccwCorner,
          cwCorner: shared[index - 1] ?? end.cwCorner,
        },
  )
  const faceFills = ends.flatMap((end, index) => {
    if (end === null || !shared[index] || shared[index - 1]) return []
    const last = shared.indexOf(null, index)
    const points = shared.slice(index, last) as Point[]
    const onFace = (ends.slice(index, last + 1) as WallEnd[])
      .flatMap(({ cwCorner, ccwCorner }) => [cwCorner, ccwCorner])
      .sort((one, other) => leftTurn(vertex, other, one))
    return [[onFace[0] as Point, ...points, onFace.at(-1) as Point]]
  })
  return { onFaces: [...onFaces, ...insideNeighbors], faceFills }
}

/** The ends at a junction, in runs of walls side by side, and the ends set apart from their run. */
interface EndRuns {
  readonly ends: readonly (WallEnd | null)[]
  readonly insideNeighbors: readonly WallEnd[]
}

/**
 * The runs without each wall that leaves from inside a thicker neighbor and ends on the face of it.
 * Its two neighbors then stand side by side, so the runs are tested again until none is left.
 */
function withoutWallsInsideNeighbors({ ends, insideNeighbors }: EndRuns): EndRuns {
  const onNeighbors = ends.map((wall, index) =>
    endOnNeighbor(ends[index - 1] ?? null, wall, ends[index + 1] ?? null),
  )
  const place = onNeighbors.findIndex((end) => end !== null)
  const inside = onNeighbors[place]
  if (!inside) return { ends, insideNeighbors }
  return withoutWallsInsideNeighbors({
    ends: ends.filter((_, index) => index !== place),
    insideNeighbors: [...insideNeighbors, inside],
  })
}

/**
 * The end of `wall` on the face of the neighbor that hides the point it shares with the other one,
 * or null where neither does.
 */
function endOnNeighbor(
  before: WallEnd | null,
  wall: WallEnd | null,
  next: WallEnd | null,
): WallEnd | null {
  const cwCorner = sharedPoint(before, wall)
  const ccwCorner = sharedPoint(wall, next)
  if (!before || !wall || !next || !cwCorner || !ccwCorner) return null
  const { spoke } = wall
  const crossing = (own: Point, neighbor: Spoke, onFace: Point): Point =>
    lineIntersection(own, spoke.out, onFace, neighbor.out) as Point
  const behindBefore = dot(subtract(before.ccwCorner, ccwCorner), leftPerp(before.spoke.out))
  if (isInsideNeighbor(before, ccwCorner, behindBefore)) {
    return { spoke, cwCorner, ccwCorner: crossing(wall.ccwCorner, before.spoke, before.ccwCorner) }
  }
  const behindNext = dot(subtract(cwCorner, next.cwCorner), leftPerp(next.spoke.out))
  if (!isInsideNeighbor(next, cwCorner, behindNext)) return null
  return { spoke, cwCorner: crossing(wall.cwCorner, next.spoke, next.cwCorner), ccwCorner }
}

/**
 * Whether `point`, which lies `behindFace` past the face line of `neighbor`, is inside that wall.
 * Around a corner it can be past the line and still short of the end of the wall.
 */
function isInsideNeighbor(neighbor: WallEnd, point: Point, behindFace: number): boolean {
  const isPastEnd = leftTurn(neighbor.cwCorner, neighbor.ccwCorner, point) < 0
  return behindFace > LENGTH_TOLERANCE_MM && isPastEnd
}

/**
 * Where the near faces of two neighbors cross outside the face that both end on, or null. Two walls
 * on different faces can cross in front of one and behind the other, so both have to see it outside.
 */
function sharedPoint(one: WallEnd | null, next: WallEnd | null): Point | null {
  if (one === null || next === null) return null
  const crossing = lineIntersection(one.ccwCorner, one.spoke.out, next.cwCorner, next.spoke.out)
  const isOutside =
    crossing !== null &&
    dot(subtract(crossing, one.ccwCorner), one.spoke.out) > LENGTH_TOLERANCE_MM &&
    dot(subtract(crossing, next.cwCorner), next.spoke.out) > LENGTH_TOLERANCE_MM &&
    ![one, next].some(({ spoke }) => isPastFreeEnd(spoke, crossing))
  return isOutside ? crossing : null
}
