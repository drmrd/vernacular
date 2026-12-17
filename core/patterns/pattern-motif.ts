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
