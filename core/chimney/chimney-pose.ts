import type { Point } from '../model/types'

/** Where a chimney stack stands and how far it is turned, in millimeters and radians. */
export interface ChimneyPose {
  readonly position: Point
  /** Counter-clockwise turn in radians. */
  readonly rotation: number
}
