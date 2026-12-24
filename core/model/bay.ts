import type { Extensions, WallSide } from './types'

/** The default window of a bay, which each new facet takes as a copy. */
export interface BayGlazing {
  /** ElementType id of a window. */
  type: string
  /** Window height in millimeters. */
  height: number
  /** Height of the sill above the finished floor, in millimeters. */
  sillHeight: number
  /** Least solid wall kept at each end of a facet, in millimeters. */
  jamb: number
}

/** The window of one facet of a bay. */
export interface BayFacetWindow {
  /** ElementType id of a window. */
  type: string
  /** Window width in millimeters. Absent means the window fills the facet less the jamb at each end. */
  width?: number
  /** Window height in millimeters. */
  height: number
  /** Height of the sill above the finished floor, in millimeters. */
  sillHeight: number
  /**
   * Millimeters from the middle of the clear span between the posts of the facet to the middle of
   * the window, positive toward the end of the host wall. Absent means centered.
   */
  offset?: number
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

/** One facet of a bay. Facets count from the end nearer the start of the host wall. */
export interface BayFacet {
  /** The window of the facet. Absent means a blank facet. */
  window?: BayFacetWindow
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

/**
 * A bay window on its host wall. Width and depth are measured at wall centerlines. The facet walls
 * and the windows are derived from the record and never stored (ADR-0280).
 */
export interface Bay {
  id: string
  /** BayType id. */
  type: string
  /** A wall of the same floor. */
  hostWallId: string
  /** Millimeters from the host wall start to the middle of the bay, along the wall. */
  position: number
  /** The side of the host wall the bay projects from. */
  side: WallSide
  /** Millimeters between the two points where the bay meets the host wall. */
  width: number
  /** Millimeters from the host wall to the front of the bay. */
  depth: number
  /** Canted form only. Degrees between a side facet and the host wall. */
  sideAngle?: number
  /** Canted form only. Angle of the side nearer the host wall end. Absent means `sideAngle`. */
  endSideAngle?: number
  /**
   * Canted and box forms only. Millimeters from the host wall to the front at the side nearer the
   * host wall end. When present, `depth` is the depth at the side nearer the host wall start.
   * Absent means `depth` at both sides.
   */
  endDepth?: number
  /**
   * Bow form only. The count of facets.
   * @asType integer
   */
  segments?: number
  /** `bracket` marks an oriel. Absent means the bay stands on the ground or on the bay below it. */
  support?: 'bracket'
  /** Millimeters from the floor to the underside of the head. Absent means open to the ceiling. */
  headHeight?: number
  /** Thickness of the facet walls in millimeters. Absent means the thickness of the host wall. */
  wallThickness?: number
  /** The default window, which new facets take. A later change leaves the facets as they are. */
  glazing?: BayGlazing
  /** One entry for each facet, in facet order. A missing entry means a blank facet. */
  facets?: BayFacet[]
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}
