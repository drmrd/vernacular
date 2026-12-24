import type { Point } from '../model/types'

/** One upright prism of a placement ghost in the 3D pane. */
export interface GhostPrism {
  /** The footprint: convex, counterclockwise, in plan millimeters. */
  readonly footprint: readonly Point[]
  /** World heights in millimeters. */
  readonly bottom: number
  readonly top: number
}

/** What a placement tool shows in the 3D pane where its placement would go. */
export interface PlacementGhost {
  readonly prisms: readonly GhostPrism[]
  /** An opaque CSS color. */
  readonly color: string
  readonly snapped: boolean
}
