import type { PatternCell, PatternMotif } from './pattern-motif'
import { patternShape } from './pattern-shape'

/** The repeat cell in millimeters at a treatment scale. */
export type PatternTiling = PatternCell

/** The repeat cell scaled by `scale`, a unitless treatment multiplier. */
export function patternTiling(motif: PatternMotif, scale: number): PatternTiling {
  const { cell } = patternShape(motif)
  return { width: cell.width * scale, height: cell.height * scale }
}
