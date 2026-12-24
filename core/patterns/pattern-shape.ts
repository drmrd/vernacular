import { blocksCellSize, blocksLineTest } from './blocks-raster'
import { coursesCellSize, coursesLineTest } from './courses-raster'
import type { CellLineTest, PatternCell, PatternMotif } from './pattern-motif'
import { seamsCellSize, seamsLineTest } from './seams-raster'

export interface PatternShape {
  /** The repeat cell in millimeters at the motif's own unit size. */
  readonly cell: PatternCell
  /**
   * The test for a point on a line, with each vertical line at least
   * `leastLine.width` wide and each horizontal line at least `leastLine.height`
   * high, in millimeters.
   */
  readonly lineTest: (leastLine: PatternCell) => CellLineTest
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
        lineTest: (leastLine) => coursesLineTest(motif, leastLine),
        lineWidth: motif.jointWidth,
        unitSize: motif.courseHeight,
      }
    case 'seams':
      return {
        cell: seamsCellSize(motif),
        lineTest: (leastLine) => seamsLineTest(motif, leastLine),
        lineWidth: motif.seamWidth,
        unitSize: motif.seamSpacing,
      }
    case 'blocks':
      return {
        cell: blocksCellSize(motif),
        lineTest: (leastLine) => blocksLineTest(motif, leastLine),
        lineWidth: motif.lineWidth,
        unitSize: motif.blockSize,
      }
  }
}
