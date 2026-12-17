import type { CellLineTest, PatternCell, PatternMotif } from './pattern-motif'

export type SeamsMotif = Extract<PatternMotif, { kind: 'seams' }>

/** One repeat cell in millimeters: one seam spacing wide and high. */
export function seamsCellSize(motif: SeamsMotif): PatternCell {
  return { width: motif.seamSpacing, height: motif.seamSpacing }
}

/** Whether a point (millimeters, from the cell's bottom-left) lies on a seam. */
export function isSeamsLine(motif: SeamsMotif): CellLineTest {
  return (xMm) => xMm < motif.seamWidth
}
