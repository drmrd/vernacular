import type { CellLineTest, LeastLine, PatternCell, PatternMotif } from './pattern-motif'

export type SeamsMotif = Extract<PatternMotif, { kind: 'seams' }>

/** One repeat cell in millimeters: one seam spacing wide and high. */
export function seamsCellSize(motif: SeamsMotif): PatternCell {
  return { width: motif.seamSpacing, height: motif.seamSpacing }
}

/** The test for a seam, drawn at least `leastLine` (millimeters) wide. */
export function seamsLineTest(motif: SeamsMotif, leastLine: LeastLine): CellLineTest {
  const seamWidth = Math.max(motif.seamWidth, leastLine.width)
  return (xMm) => xMm < seamWidth
}
