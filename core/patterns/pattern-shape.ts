import { blocksCellSize, isBlocksLine } from './blocks-raster'
import { coursesCellSize, isCoursesLine } from './courses-raster'
import type { CellLineTest, PatternCell, PatternMotif } from './pattern-motif'
import { isSeamsLine, seamsCellSize } from './seams-raster'

export interface PatternShape {
  /** The repeat cell in millimeters at the motif's own unit size. */
  readonly cell: PatternCell
  /** Whether a point in the cell, in millimeters, lies on a line. */
  readonly isLine: CellLineTest
  /** The width of the joint, seam, or slat line in millimeters. */
  readonly lineWidth: number
  /** The motif's own repeat length in millimeters: course height, seam spacing, or block size. */
  readonly unitSize: number
}

export function patternShape(motif: PatternMotif): PatternShape {
  switch (motif.kind) {
    case 'courses':
      return {
        cell: coursesCellSize(motif),
        isLine: isCoursesLine(motif),
        lineWidth: motif.jointWidth,
        unitSize: motif.courseHeight,
      }
    case 'seams':
      return {
        cell: seamsCellSize(motif),
        isLine: isSeamsLine(motif),
        lineWidth: motif.seamWidth,
        unitSize: motif.seamSpacing,
      }
    case 'blocks':
      return {
        cell: blocksCellSize(motif),
        isLine: isBlocksLine(motif),
        lineWidth: motif.lineWidth,
        unitSize: motif.blockSize,
      }
  }
}
