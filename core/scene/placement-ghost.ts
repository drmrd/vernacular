import type { Point } from '../model/types'

/** One upright prism of a placement ghost in the 3D pane. */
export interface GhostPrism {
  /** The footprint: convex, counterclockwise, in plan millimeters. */
  readonly footprint: readonly Point[]
  /** World heights in millimeters. */
  readonly bottom: number
  readonly top: number
}
