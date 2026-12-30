import type { CellLineTest, LeastLine, PatternCell, PatternMotif } from './pattern-motif'

export type BattensMotif = Extract<PatternMotif, { kind: 'battens' }>

/** One repeat cell in millimeters: one batten spacing wide and high. */
export function battensCellSize(motif: BattensMotif): PatternCell {
  return { width: motif.spacing, height: motif.spacing }
}

/**
 * The test for the shadow on each side of a batten, drawn at least `leastLine` (millimeters)
 * wide. A wider line does not move the second shadow.
 */
export function battensLineTest(motif: BattensMotif, leastLine: LeastLine): CellLineTest {
  const shadowWidth = Math.max(motif.shadowWidth, leastLine.width)
  const secondShadowStart = motif.shadowWidth + motif.battenWidth
  return (xMm) =>
    xMm < shadowWidth || (xMm >= secondShadowStart && xMm < secondShadowStart + shadowWidth)
}
