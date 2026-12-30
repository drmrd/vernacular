export type BondUnit = 'stretcher' | 'header'

/** A part of a stretcher module or of a header module, joint included. */
export type BondStep = 'half-stretcher' | 'half-header' | 'third-stretcher'

export interface BondCourse {
  /** The bricks of the course in order. The list repeats along the course. At least one. */
  units: readonly BondUnit[]
  /** The course is moved toward greater x by the sum of these. Empty means not moved. */
  shift: readonly BondStep[]
}

/**
 * A procedural surface pattern, described in millimeters at scale 1. The motif
 * names the repeat structure; colors come from the treatment that uses it.
 */
export type PatternMotif =
  | {
      kind: 'courses'
      unitWidth: number
      courseHeight: number
      /** Fraction (0 to 1) of a unit by which the second course shifts its joints. */
      stagger: number
      jointWidth: number
    }
  | { kind: 'seams'; seamSpacing: number; seamWidth: number }
  | { kind: 'blocks'; blockSize: number; slatsPerBlock: number; lineWidth: number }
  | { kind: 'plain' }
  | {
      kind: 'laps'
      /** The height of a board that the board above leaves in view. */
      exposure: number
      shadowWidth: number
    }
  | {
      kind: 'battens'
      /** From one batten to the next, measured between the same edges. */
      spacing: number
      battenWidth: number
      shadowWidth: number
    }
  | {
      kind: 'bond'
      /** A stretcher plus one vertical joint. */
      stretcherModule: number
      /**
       * How many headers with their joints fill one stretcher module: a whole number,
       * 2 for most bricks and 3 for a long one.
       */
      headersPerStretcher: number
      /** The brick height plus one bed joint. The unit size of the motif. */
      courseHeight: number
      jointWidth: number
      /** The courses of one repeat, from the bottom of the cell up. At least one. */
      courses: readonly BondCourse[]
    }
  | {
      kind: 'diamonds'
      repeatWidth: number
      /** The unit size of the motif. */
      repeatHeight: number
      /** One figure stands in the middle of the repeat and one more on its corners. */
      figureWidth: number
      figureHeight: number
    }

/** One repeat cell in millimeters. */
export interface PatternCell {
  readonly width: number
  readonly height: number
}

/** Whether a point (millimeters, from the cell's bottom-left) lies on a line of the pattern. */
export type CellLineTest = (xMm: number, yMm: number) => boolean

/** The least size in millimeters at which a line is drawn. */
export interface LeastLine {
  /** For a line that runs up. */
  readonly width: number
  /** For a line that runs across. */
  readonly height: number
}
