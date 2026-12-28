import { battensCellSize, battensLineTest, type BattensMotif } from './battens-raster'
import { blocksCellSize, blocksLineTest, type BlocksMotif } from './blocks-raster'
import { bondCellSize, bondLineTest, type BondMotif } from './bond-raster'
import { coursesCellSize, coursesLineTest, type CoursesMotif } from './courses-raster'
import { diamondsCellSize, diamondsLineTest, type DiamondsMotif } from './diamonds-raster'
import { lapsCellSize, lapsLineTest, type LapsMotif } from './laps-raster'
import type { CellLineTest, LeastLine, PatternCell, PatternMotif } from './pattern-motif'
import { plainCellSize, plainLineTest } from './plain-raster'
import { seamsCellSize, seamsLineTest, type SeamsMotif } from './seams-raster'

export interface PatternShape {
  /** The repeat cell in millimeters at the motif's own unit size. */
  readonly cell: PatternCell
  /** The test for a point on a line, with no line drawn thinner than `leastLine`. */
  readonly lineTest: (leastLine: LeastLine) => CellLineTest
  /** The width of the joint, seam, slat, shadow line, or figure in millimeters. */
  readonly lineWidth: number
  /** The motif's own repeat length in millimeters: for example the course height or the seam spacing. */
  readonly unitSize: number
}

function plainShape(): PatternShape {
  const cell = plainCellSize()
  const lineWidth = cell.width // no line to resolve, so the raster keeps its smallest side
  return { cell, lineTest: plainLineTest, lineWidth, unitSize: cell.width }
}

function coursesShape(motif: CoursesMotif): PatternShape {
  return {
    cell: coursesCellSize(motif),
    lineTest: (leastLine) => coursesLineTest(motif, leastLine),
    lineWidth: motif.jointWidth,
    unitSize: motif.courseHeight,
  }
}

function seamsShape(motif: SeamsMotif): PatternShape {
  return {
    cell: seamsCellSize(motif),
    lineTest: (leastLine) => seamsLineTest(motif, leastLine),
    lineWidth: motif.seamWidth,
    unitSize: motif.seamSpacing,
  }
}

function blocksShape(motif: BlocksMotif): PatternShape {
  return {
    cell: blocksCellSize(motif),
    lineTest: (leastLine) => blocksLineTest(motif, leastLine),
    lineWidth: motif.lineWidth,
    unitSize: motif.blockSize,
  }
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

function bondShape(motif: BondMotif): PatternShape {
  return {
    cell: bondCellSize(motif),
    lineTest: (leastLine) => bondLineTest(motif, leastLine),
    lineWidth: motif.jointWidth,
    unitSize: motif.courseHeight,
  }
}

function diamondsShape(motif: DiamondsMotif): PatternShape {
  return {
    cell: diamondsCellSize(motif),
    lineTest: (leastLine) => diamondsLineTest(motif, leastLine),
    lineWidth: Math.min(motif.figureWidth, motif.figureHeight),
    unitSize: motif.repeatHeight,
  }
}

export function patternShape(motif: PatternMotif): PatternShape {
  switch (motif.kind) {
    case 'courses':
      return coursesShape(motif)
    case 'seams':
      return seamsShape(motif)
    case 'blocks':
      return blocksShape(motif)
    case 'plain':
      return plainShape()
    case 'laps':
      return lapsShape(motif)
    case 'battens':
      return battensShape(motif)
    case 'bond':
      return bondShape(motif)
    case 'diamonds':
      return diamondsShape(motif)
  }
}
