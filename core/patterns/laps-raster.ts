import type { CellLineTest, LeastLine, PatternCell, PatternMotif } from './pattern-motif'

export type LapsMotif = Extract<PatternMotif, { kind: 'laps' }>

/** One repeat cell in millimeters: one exposure wide and high. */
export function lapsCellSize(motif: LapsMotif): PatternCell {
  return { width: motif.exposure, height: motif.exposure }
}

/** The test for the shadow at the foot of a board, drawn at least `leastLine` (millimeters) high. */
export function lapsLineTest(motif: LapsMotif, leastLine: LeastLine): CellLineTest {
  const shadowHeight = Math.max(motif.shadowWidth, leastLine.height)
  return (_xMm, yMm) => yMm < shadowHeight
}
