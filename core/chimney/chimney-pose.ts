import type { Point } from '../model/types'

/** Where a chimney stack stands and how far it is turned, in millimeters and radians. */
export interface ChimneyPose {
  readonly position: Point
  /** Counter-clockwise turn, at least zero and less than a half turn. */
  readonly rotation: number
}
