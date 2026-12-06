import type { Extensions, Point } from './types'

/** How one edge of a roof outline meets the roof. */
export type RoofEdgeKind = 'eave' | 'gable' | 'abutting'

export interface RoofEdge {
  id: string
  /** Start corner in plan millimeters. The edge runs to the next edge's start. */
  start: Point
  kind: RoofEdgeKind
}

export interface Roof {
  id: string
  name?: string
  /** Closed convex loop on the plate line, counterclockwise, at least three edges. */
  outline: RoofEdge[]
  /** Rise over run. 0.5 is a rise of 6 in 12. */
  pitch: number
  /** Horizontal overhang past each eave edge, in millimeters. */
  overhang: number
  /** Horizontal overhang past each gable edge, in millimeters. */
  rakeOverhang: number
  /** Plate height above the host floor's finished floor. Absent means the floor's `defaultCeilingHeight`. */
  plateHeight?: number
  extensions?: Extensions
}
