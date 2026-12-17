import { blocksCellSize } from './blocks-raster'
import { coursesCellSize } from './courses-raster'
import type { PatternCell, PatternMotif } from './pattern-motif'
import { seamsCellSize } from './seams-raster'

/** The repeat cell in millimeters at a treatment scale. */
export type PatternTiling = PatternCell

function motifCellSize(motif: PatternMotif): PatternCell {
  switch (motif.kind) {
    case 'courses':
      return coursesCellSize(motif)
    case 'seams':
      return seamsCellSize(motif)
    case 'blocks':
      return blocksCellSize(motif)
  }
}

export function patternTiling(motif: PatternMotif, scale: number): PatternTiling {
  const cell = motifCellSize(motif)
  return { width: cell.width * scale, height: cell.height * scale }
}
