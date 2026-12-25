import type { BayFloor } from '../bay/bay-placement'
import type { Point } from '../model/types'
import { isPointFootprint } from '../topology/wall-footprint'
import { floorNetworkFor } from '../topology/wall-network-memo'

/** One long wall face; the wall body lies to the right of the direction `start` to `end`. */
export interface WallFaceLine {
  readonly start: Point
  readonly end: Point
  /** True for the face on the left-hand normal side of the wall's own direction. */
  readonly positiveSide: boolean
}

/**
 * Both long faces of every wall piece as drawn, with the facets of the bays in place of the open
 * stretches of their walls. The faces are mitered at corners, each running with the wall body on its
 * right. A piece with a footprint of one point has no face.
 */
export function wallFaceLines(floor: BayFloor): readonly WallFaceLine[] {
  return floorNetworkFor(floor)
    .footprints.filter((footprint) => !isPointFootprint(footprint))
    .flatMap((footprint) => [
      { start: footprint.aPlus, end: footprint.bPlus, positiveSide: true },
      { start: footprint.bMinus, end: footprint.aMinus, positiveSide: false },
    ])
}
