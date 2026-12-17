import type { PatternCell, PatternMotif } from './pattern-motif'
import { patternShape } from './pattern-shape'

/** The repeat cell in millimeters at a chosen unit size. */
export type PatternTiling = PatternCell

/** The motif's own repeat length in millimeters: course height, seam spacing, or block size. */
export function motifUnitSize(motif: PatternMotif): number {
  return patternShape(motif).unitSize
}

/**
 * The repeat cell scaled so the motif's unit size becomes `unitSize`, in millimeters.
 * A `unitSize` that is not a finite number above 0 leaves the cell unchanged.
 */
export function patternTiling(motif: PatternMotif, unitSize: number): PatternTiling {
  const { cell, unitSize: motifUnit } = patternShape(motif)
  if (!Number.isFinite(unitSize) || unitSize <= 0) return cell
  const factor = unitSize / motifUnit
  return { width: cell.width * factor, height: cell.height * factor }
}
