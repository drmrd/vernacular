import type { PatternMotif } from './pattern-motif'

export type SeamsMotif = Extract<PatternMotif, { kind: 'seams' }>

/** One repeat cell in millimeters: one seam spacing wide and high. */
export function seamsCellSize(motif: SeamsMotif): { width: number; height: number } {
  return { width: motif.seamSpacing, height: motif.seamSpacing }
}

/** Whether a point (millimeters, from the cell's bottom-left) lies on a seam. */
export function isSeamsLine(motif: SeamsMotif): (xMm: number, yMm: number) => boolean {
  return (xMm) => xMm < motif.seamWidth
}
