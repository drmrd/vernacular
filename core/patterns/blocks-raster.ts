import type { PatternMotif } from './pattern-motif'

export type BlocksMotif = Extract<PatternMotif, { kind: 'blocks' }>

const BLOCKS_PER_SIDE = 2

/** One repeat cell in millimeters: a square of two by two blocks. */
export function blocksCellSize(motif: BlocksMotif): { width: number; height: number } {
  const side = BLOCKS_PER_SIDE * motif.blockSize
  return { width: side, height: side }
}

/** Whether a point (millimeters, from the cell's bottom-left) lies on a slat line. */
export function isBlocksLine(motif: BlocksMotif): (xMm: number, yMm: number) => boolean {
  const pitch = motif.blockSize / motif.slatsPerBlock
  return (xMm, yMm) => {
    const inRightColumn = xMm >= motif.blockSize
    const inTopRow = yMm >= motif.blockSize
    const horizontalSlats = inRightColumn === inTopRow
    const acrossSlats = (horizontalSlats ? yMm : xMm) % motif.blockSize
    return acrossSlats % pitch < motif.lineWidth
  }
}
