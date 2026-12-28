import { halfPlaneLeftOf, signedDistance } from '../geometry/convex-clip'
import {
  expandBounds,
  type PlanBounds,
  planBoundsOf,
  planBoundsOverlap,
  requiredPlanBounds,
} from '../geometry/plan-bounds'
import { distance, pointBetween } from '../geometry/point'
import { ringEdges } from '../geometry/ring-edges'
import { nearestPointOnSegment, pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { leftTurn } from '../geometry/vector'
import type { Point } from '../model/types'

/** The two corners of one end of a wall piece. */
export type WallEnd = readonly [Point, Point]

/** The corners, in order, of a convex piece of a wall or of a junction fill, as drawn. */
export type WallBody = readonly Point[]

export type FaceLine = readonly [Point, Point]

/** Whether a box meets the box around `face`; the null box of no corners meets nothing. */
function boxNearFace(face: FaceLine): (box: PlanBounds | null) => boolean {
  const reach = expandBounds(requiredPlanBounds(face), LENGTH_TOLERANCE_MM)
  return (box) => box !== null && planBoundsOverlap(reach, box)
}

/**
 * A cheap test that passes every wall end with both corners on `face`, so the exact test runs only
 * for the ends near it. A box alone would keep far ends beside a slanted face, so one corner must
 * also lie close to the line of the face.
 */
function nearFace([start, end]: FaceLine): (wallEnd: WallEnd) => boolean {
  const boxIsNear = boxNearFace([start, end])
  const mostTurn = LENGTH_TOLERANCE_MM * distance(start, end)
  return (wallEnd) => {
    const [corner] = wallEnd
    return Math.abs(leftTurn(start, end, corner)) <= mostTurn && boxIsNear(planBoundsOf(wallEnd))
  }
}

/** Whether both corners of `wallEnd` lie on `face`. */
function standsOn([start, end]: FaceLine, wallEnd: WallEnd): boolean {
  return wallEnd.every((corner) => pointOnSegment(corner, start, end, LENGTH_TOLERANCE_MM))
}

/**
 * `face` without the stretch that `wallEnd` stands on: the two pieces beside it when both corners
 * of the end lie on the face, as where a thin wall ends on the near face of a thick one at a sharp
 * corner (ADR-0320, rule 8), and the whole face otherwise.
 */
function withoutStretchUnder(face: FaceLine, wallEnd: WallEnd): readonly FaceLine[] {
  if (!standsOn(face, wallEnd)) return [face]
  const [start, end] = face
  const fromStart = (corner: Point): number => distance(start, corner)
  const [near, far] = [...wallEnd].sort((one, other) => fromStart(one) - fromStart(other)) as [
    Point,
    Point,
  ]
  return [
    [start, near],
    [far, end],
  ]
}

/** The parts of a face line beside the wall ends that stand on it, from its start to its end. */
export function withoutMouths(face: FaceLine, ends: readonly WallEnd[]): readonly FaceLine[] {
  return ends
    .filter(nearFace(face))
    .reduce<
      readonly FaceLine[]
    >((pieces, wallEnd) => pieces.flatMap((piece) => withoutStretchUnder(piece, wallEnd)), [face])
}

/**
 * What `withoutMouths` leaves of one part of a face, as where openings cut the face. The wall ends
 * are looked up on the whole `face`, because a part can hold just one corner of an end.
 */
export function partWithoutMouths(
  face: FaceLine,
  part: FaceLine,
  ends: readonly WallEnd[],
): readonly FaceLine[] {
  const heldInPart = ends
    .filter(nearFace(face))
    .filter((wallEnd) => standsOn(face, wallEnd))
    .map(
      ([one, other]): WallEnd => [
        nearestPointOnSegment(one, ...part),
        nearestPointOnSegment(other, ...part),
      ],
    )
  return withoutMouths(part, heldInPart).filter(([from, to]) => !pointsCoincide(from, to))
}

/** The points where the outline of `body` meets `face`, in order from its start. */
function pointsOnOutline([start, end]: FaceLine, body: WallBody): readonly Point[] {
  const line = halfPlaneLeftOf(start, end)
  return ringEdges(body)
    .flatMap(({ from, to }) => {
      const [atFrom, atTo] = [signedDistance(from, line), signedDistance(to, line)]
      if (Math.abs(atFrom) <= LENGTH_TOLERANCE_MM) return [from]
      return atFrom * atTo < 0 ? [pointBetween(from, to, atFrom / (atFrom - atTo))] : []
    })
    .map((point) => nearestPointOnSegment(point, start, end))
    .sort((one, other) => distance(start, one) - distance(start, other))
}

/** `face` from where it leaves `body`, or the whole face when the body hides neither of its ends. */
function withoutEndInside(face: FaceLine, body: WallBody): readonly FaceLine[] {
  const [start, end] = face
  const onOutline = pointsOnOutline(face, body)
  const [near, far] = [onOutline[0] ?? start, onOutline.at(-1) ?? start]
  if (pointsCoincide(near, far)) return [face]
  const beside: readonly FaceLine[] = [
    [start, near],
    [far, end],
  ]
  const standing = beside.filter(([from, to]) => !pointsCoincide(from, to))
  return standing.length < beside.length ? standing : [face]
}

/** The bodies that can hide an end of a face. */
export type BodiesAt = (face: FaceLine) => readonly WallBody[]

/** The bodies whose box meets a face. Each box is taken once, for all the faces that are asked. */
export function bodiesMeeting(bodies: readonly WallBody[]): BodiesAt {
  const boxed = bodies.map((body) => ({ body, box: planBoundsOf(body) }))
  return (face) => {
    const boxIsNear = boxNearFace(face)
    return boxed.filter(({ box }) => boxIsNear(box)).map(({ body }) => body)
  }
}

/**
 * Those of `bodiesAt` that reach out past the face. The wall of the face does not, and neither does
 * one that lies inside it, flush with the face. A face that is asked about has to run with its wall on
 * the right: reversed, it keeps the bodies inside the wall.
 */
export function reachingPast(bodiesAt: BodiesAt): BodiesAt {
  return (face) => {
    const outside = halfPlaneLeftOf(...face)
    return bodiesAt(face).filter((body) =>
      body.some((corner) => signedDistance(corner, outside) > LENGTH_TOLERANCE_MM),
    )
  }
}

/**
 * What the other bodies leave of a face when they hide an end of it. The face then holds only part
 * of a mouth: a partition across the outer corner of two walls hides the tip of both faces, and a
 * wall on the far side can split a thick wall inside a mouth (ADR-0331, decision 10).
 */
export function withoutHiddenEnds(
  face: FaceLine,
  bodies: readonly WallBody[],
): readonly FaceLine[] {
  return bodies.reduce<readonly FaceLine[]>(
    (pieces, body) => pieces.flatMap((piece) => withoutEndInside(piece, body)),
    [face],
  )
}
