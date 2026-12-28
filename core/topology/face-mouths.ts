import { expandBounds, planBoundsOverlap, requiredPlanBounds } from '../geometry/plan-bounds'
import { distance } from '../geometry/point'
import { nearestPointOnSegment, pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { leftTurn } from '../geometry/vector'
import type { Point } from '../model/types'

/** The two corners of one end of a wall piece. */
export type WallEnd = readonly [Point, Point]

export type FaceLine = readonly [Point, Point]

/**
 * A cheap test that passes every wall end with both corners on `face`, so the exact test runs only
 * for the ends near it. A box alone would keep far ends beside a slanted face, so one corner must
 * also lie close to the line of the face.
 */
function nearFace([start, end]: FaceLine): (wallEnd: WallEnd) => boolean {
  const reach = expandBounds(requiredPlanBounds([start, end]), LENGTH_TOLERANCE_MM)
  const mostTurn = LENGTH_TOLERANCE_MM * distance(start, end)
  return (wallEnd) => {
    const [corner] = wallEnd
    return (
      Math.abs(leftTurn(start, end, corner)) <= mostTurn &&
      planBoundsOverlap(reach, requiredPlanBounds(wallEnd))
    )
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
