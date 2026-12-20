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

/** How a bay is carried. `bracket` marks an oriel. */
export type BaySupport = 'bracket'
