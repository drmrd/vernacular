import type { CellLineTest, LeastLine, PatternCell, PatternMotif } from './pattern-motif'

export type BlocksMotif = Extract<PatternMotif, { kind: 'blocks' }>

const BLOCKS_PER_SIDE = 2

/** One repeat cell in millimeters: a square of two by two blocks. */
export function blocksCellSize(motif: BlocksMotif): PatternCell {
  const side = BLOCKS_PER_SIDE * motif.blockSize
  return { width: side, height: side }
}

/** The test for a slat line, drawn at least `leastLine` (millimeters) high or wide. */
export function blocksLineTest(motif: BlocksMotif, leastLine: LeastLine): CellLineTest {
  const pitch = motif.blockSize / motif.slatsPerBlock
  const horizontalLineHeight = Math.max(motif.lineWidth, leastLine.height)
  const verticalLineWidth = Math.max(motif.lineWidth, leastLine.width)
  return (xMm, yMm) => {
    const inRightColumn = xMm >= motif.blockSize
    const inTopRow = yMm >= motif.blockSize
    const horizontalSlats = inRightColumn === inTopRow
    const offsetInBlock = (horizontalSlats ? yMm : xMm) % motif.blockSize
    return offsetInBlock % pitch < (horizontalSlats ? horizontalLineHeight : verticalLineWidth)
  }
}
