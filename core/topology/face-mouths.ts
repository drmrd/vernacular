import { expandBounds, planBoundsOverlap, requiredPlanBounds } from '../geometry/plan-bounds'
import { distance } from '../geometry/point'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'

/** The two corners of one end of a wall piece. */
export type WallEnd = readonly [Point, Point]

type FaceLine = readonly [Point, Point]

/**
 * A cheap test that passes every wall end with both corners on `face`, so the exact test runs only
 * for the ends near it. A box alone would keep far ends beside a slanted face, so one corner must
 * also lie close to the line of the face.
 */
function nearFace([start, end]: FaceLine): (wallEnd: WallEnd) => boolean {
  const reach = expandBounds(requiredPlanBounds([start, end]), LENGTH_TOLERANCE_MM)
  const alongX = end.x - start.x
  const alongY = end.y - start.y
  const farthestCross = LENGTH_TOLERANCE_MM * Math.hypot(alongX, alongY)
  return (wallEnd) => {
    const [corner] = wallEnd
    const cross = alongX * (corner.y - start.y) - alongY * (corner.x - start.x)
    return Math.abs(cross) <= farthestCross && planBoundsOverlap(reach, requiredPlanBounds(wallEnd))
  }
}

/**
 * `face` without the stretch that `wallEnd` stands on: the two pieces beside it when both corners
 * of the end lie on the face, as where a thin wall ends on the near face of a thick one at a sharp
 * corner (ADR-0320, rule 8), and the whole face otherwise.
 */
function withoutStretchUnder(face: FaceLine, wallEnd: WallEnd): readonly FaceLine[] {
  const [start, end] = face
  const liesOnFace = (corner: Point): boolean =>
    pointOnSegment(corner, start, end, LENGTH_TOLERANCE_MM)
  if (!wallEnd.every(liesOnFace)) return [face]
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
