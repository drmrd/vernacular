import type { BayFloor } from '../bay/bay-placement'
import { halfPlaneLeftOf, signedDistance } from '../geometry/convex-clip'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import {
  type WallBody,
  type WallEnd,
  withoutHiddenEnds,
  withoutMouths,
} from '../topology/face-mouths'
import { isPointFootprint, type WallFootprint } from '../topology/wall-footprint'
import { floorNetworkFor } from '../topology/wall-network-memo'

/** One long wall face; the wall body lies to the right of the direction `start` to `end`. */
export interface WallFaceLine {
  readonly start: Point
  readonly end: Point
  /** True for the face on the left-hand normal side of the wall's own direction. */
  readonly positiveSide: boolean
}

function endsOf({ aPlus, aMinus, bPlus, bMinus }: WallFootprint): readonly WallEnd[] {
  return [
    [aPlus, aMinus],
    [bPlus, bMinus],
  ]
}

function bodyOf({ aPlus, aMinus, bPlus, bMinus }: WallFootprint): WallBody {
  return [aPlus, bPlus, bMinus, aMinus]
}

/**
 * Whether a wall body reaches out past `face`. The wall of the face does not, and neither does one
 * that lies inside it, flush with the face.
 */
function reachesPast({ start, end }: WallFaceLine): (body: WallBody) => boolean {
  const outside = halfPlaneLeftOf(start, end)
  return (body) => body.some((corner) => signedDistance(corner, outside) > LENGTH_TOLERANCE_MM)
}

function longFacesOf({ aPlus, aMinus, bPlus, bMinus }: WallFootprint): readonly WallFaceLine[] {
  return [
    { start: aPlus, end: bPlus, positiveSide: true },
    { start: bMinus, end: aMinus, positiveSide: false },
  ]
}

/**
 * Both long faces of every wall piece as drawn, with the facets of the bays in place of the open
 * stretches of their walls. The faces are mitered at corners, each running with the wall body on its
 * right, and a face stops where the end of another wall stands on it or hides its end. A piece with
 * a footprint of one point has no face.
 */
export function wallFaceLines(floor: BayFloor): readonly WallFaceLine[] {
  const footprints = floorNetworkFor(floor).footprints.filter(
    (footprint) => !isPointFootprint(footprint),
  )
  const wallEnds = footprints.flatMap(endsOf)
  const bodies = footprints.map(bodyOf)
  return footprints.flatMap(longFacesOf).flatMap((face) =>
    withoutHiddenEnds([face.start, face.end], bodies.filter(reachesPast(face)))
      .flatMap((shown) => withoutMouths(shown, wallEnds))
      .map(([start, end]) => ({ start, end, positiveSide: face.positiveSide })),
  )
}
