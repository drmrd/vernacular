import type { Point, Wall } from '../model/types'
import { wallNetworkFor } from '../topology/wall-network-memo'

export interface WallFaceLine {
  readonly start: Point
  /** The wall body lies to the right of `start` to `end`. */
  readonly end: Point
  /** True for the face on the left-hand normal side of the wall's own direction. */
  readonly positiveSide: boolean
}

/** Both long faces of every wall piece, mitered at corners, each running with the wall body on its right. */
export function wallFaceLines(walls: readonly Wall[]): readonly WallFaceLine[] {
  return wallNetworkFor(walls).footprints.flatMap((footprint) => [
    { start: footprint.aPlus, end: footprint.bPlus, positiveSide: true },
    { start: footprint.bMinus, end: footprint.aMinus, positiveSide: false },
  ])
}
