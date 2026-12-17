import { blocksCellSize, isBlocksLine } from './blocks-raster'
import { coursesCellSize, isCoursesLine } from './courses-raster'
import type { CellLineTest, PatternCell, PatternMotif } from './pattern-motif'
import { isSeamsLine, seamsCellSize } from './seams-raster'

export interface PatternShape {
  /** The repeat cell in millimeters at scale 1. */
  readonly cell: PatternCell
  /** Whether a point in the cell, in millimeters, lies on a line. */
  readonly isLine: CellLineTest
}

export function patternShape(motif: PatternMotif): PatternShape {
  switch (motif.kind) {
    case 'courses':
      return { cell: coursesCellSize(motif), isLine: isCoursesLine(motif) }
    case 'seams':
      return { cell: seamsCellSize(motif), isLine: isSeamsLine(motif) }
    case 'blocks':
      return { cell: blocksCellSize(motif), isLine: isBlocksLine(motif) }
  }
}
