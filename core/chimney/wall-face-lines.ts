import type { BayFloor } from '../bay/bay-placement'
import { distance } from '../geometry/point'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import { isPointFootprint, type WallFootprint } from '../topology/wall-footprint'
import { floorNetworkFor } from '../topology/wall-network-memo'

/** One long wall face; the wall body lies to the right of the direction `start` to `end`. */
export interface WallFaceLine {
  readonly start: Point
  readonly end: Point
  /** True for the face on the left-hand normal side of the wall's own direction. */
  readonly positiveSide: boolean
}

/** The two corners of one end of a wall piece. */
type WallEnd = readonly [Point, Point]

function endsOf({ aPlus, aMinus, bPlus, bMinus }: WallFootprint): readonly WallEnd[] {
  return [
    [aPlus, aMinus],
    [bPlus, bMinus],
  ]
}

function longFacesOf({ aPlus, aMinus, bPlus, bMinus }: WallFootprint): readonly WallFaceLine[] {
  return [
    { start: aPlus, end: bPlus, positiveSide: true },
    { start: bMinus, end: aMinus, positiveSide: false },
  ]
}

/**
 * `face` without the stretch that `wallEnd` stands on: the two pieces beside it when both corners
 * of the end lie on the face, as where a thin wall ends on the near face of a thick one at a sharp
 * corner (ADR-0320, rule 8), and the whole face otherwise.
 */
function withoutStretchUnder(face: WallFaceLine, wallEnd: WallEnd): readonly WallFaceLine[] {
  const liesOnFace = (corner: Point): boolean =>
    pointOnSegment(corner, face.start, face.end, LENGTH_TOLERANCE_MM)
  if (!wallEnd.every(liesOnFace)) return [face]
  const fromStart = (corner: Point): number => distance(face.start, corner)
  const [near, far] = [...wallEnd].sort((one, other) => fromStart(one) - fromStart(other)) as [
    Point,
    Point,
  ]
  return [
    { ...face, end: near },
    { ...face, start: far },
  ]
}

/**
 * Both long faces of every wall piece as drawn, with the facets of the bays in place of the open
 * stretches of their walls. The faces are mitered at corners, each running with the wall body on its
 * right, and a face stops where the end of another wall stands on it. A piece with a footprint of
 * one point has no face.
 */
export function wallFaceLines(floor: BayFloor): readonly WallFaceLine[] {
  const footprints = floorNetworkFor(floor).footprints.filter(
    (footprint) => !isPointFootprint(footprint),
  )
  const wallEnds = footprints.flatMap(endsOf)
  return footprints
    .flatMap(longFacesOf)
    .flatMap((face) =>
      wallEnds.reduce<readonly WallFaceLine[]>(
        (pieces, wallEnd) => pieces.flatMap((piece) => withoutStretchUnder(piece, wallEnd)),
        [face],
      ),
    )
}
