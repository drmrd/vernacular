import { battensCellSize, battensLineTest, type BattensMotif } from './battens-raster'
import { blocksCellSize, blocksLineTest } from './blocks-raster'
import { coursesCellSize, coursesLineTest } from './courses-raster'
import { lapsCellSize, lapsLineTest, type LapsMotif } from './laps-raster'
import type { CellLineTest, LeastLine, PatternCell, PatternMotif } from './pattern-motif'
import { plainCellSize, plainLineTest } from './plain-raster'
import { seamsCellSize, seamsLineTest } from './seams-raster'

export interface PatternShape {
  /** The repeat cell in millimeters at the motif's own unit size. */
  readonly cell: PatternCell
  /** The test for a point on a line, with no line drawn thinner than `leastLine`. */
  readonly lineTest: (leastLine: LeastLine) => CellLineTest
  /** The width of the joint, seam, slat, or shadow line in millimeters. */
  readonly lineWidth: number
  /** The motif's own repeat length in millimeters: for example the course height or the seam spacing. */
  readonly unitSize: number
}

function plainShape(): PatternShape {
  const cell = plainCellSize()
  return { cell, lineTest: plainLineTest, lineWidth: cell.width, unitSize: cell.width }
}

function lapsShape(motif: LapsMotif): PatternShape {
  return {
    cell: lapsCellSize(motif),
    lineTest: (leastLine) => lapsLineTest(motif, leastLine),
    lineWidth: motif.shadowWidth,
    unitSize: motif.exposure,
  }
}

function battensShape(motif: BattensMotif): PatternShape {
  return {
    cell: battensCellSize(motif),
    lineTest: (leastLine) => battensLineTest(motif, leastLine),
    lineWidth: motif.shadowWidth,
    unitSize: motif.spacing,
  }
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
    case 'plain':
      return plainShape()
    case 'laps':
      return lapsShape(motif)
    case 'battens':
      return battensShape(motif)
  }
}
