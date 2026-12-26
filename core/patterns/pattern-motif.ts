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
