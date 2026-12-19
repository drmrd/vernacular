import type { Extensions, Point } from './types'

/** How one edge of a roof outline meets the roof. */
export type RoofEdgeKind = 'eave' | 'gable' | 'abutting'

export interface RoofEdge {
  id: string
  /** Start corner in plan millimeters. The edge runs to the next edge's start. */
  start: Point
  kind: RoofEdgeKind
}

/** One bend of a roof profile: the slope changes at a height above the plate. */
export interface RoofBreak {
  /**
   * Height of the bend above the plate line, in millimeters.
   * @exclusiveMinimum 0
   */
  height: number
  /**
   * Rise over run of the plane above the bend. 0 is a flat deck.
   * @minimum 0
   */
  pitchAbove: number
}

/**
 * A roof whose slope changes with height, such as a mansard or a gambrel (ADR-0284). Each break
 * height is above 0. The list holds one entry for now.
 */
export interface RoofProfile {
  /**
   * The bends from the plate upward. The roof's own `pitch` applies below the first.
   * @minItems 1
   */
  breaks: RoofBreak[]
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
  /** Where the slope changes with height. Absent means one plane of the roof's `pitch`. */
  profile?: RoofProfile
  extensions?: Extensions
}
