import type { CellLineTest, LeastLine, PatternCell, PatternMotif } from './pattern-motif'

export type DiamondsMotif = Extract<PatternMotif, { kind: 'diamonds' }>

/** One repeat cell in millimeters: one figure in the middle and one more on the corners. */
export function diamondsCellSize(motif: DiamondsMotif): PatternCell {
  return { width: motif.repeatWidth, height: motif.repeatHeight }
}

/**
 * The test for a figure, drawn at least two `leastLine` (millimeters) wide and high. The center of
 * a cell falls between pixels, so a figure one pixel wide would hold no pixel center.
 */
export function diamondsLineTest(motif: DiamondsMotif, leastLine: LeastLine): CellLineTest {
  const halfWidth = Math.max(motif.figureWidth / 2, leastLine.width)
  const halfHeight = Math.max(motif.figureHeight / 2, leastLine.height)
  const isOnFigure = (dxMm: number, dyMm: number) => dxMm / halfWidth + dyMm / halfHeight <= 1
  return (xMm, yMm) => {
    const fromCenterX = Math.abs(xMm - motif.repeatWidth / 2)
    const fromCenterY = Math.abs(yMm - motif.repeatHeight / 2)
    const fromCornerX = motif.repeatWidth / 2 - fromCenterX
    const fromCornerY = motif.repeatHeight / 2 - fromCenterY
    return isOnFigure(fromCenterX, fromCenterY) || isOnFigure(fromCornerX, fromCornerY)
  }
}
