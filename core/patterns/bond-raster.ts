import { greatestCommonDivisor, positiveModulo } from '../arithmetic/remainders'
import type { BrickSize } from '../model/paint'
import type {
  BondCourse,
  BondStep,
  BondUnit,
  CellLineTest,
  LeastLine,
  PatternCell,
  PatternMotif,
} from './pattern-motif'

export type BondMotif = Extract<PatternMotif, { kind: 'bond' }>

/** One brick of a course, with the vertical joint at its start. */
export interface BondBrick {
  readonly kind: BondUnit
  /** Millimeters from the left edge of the cell: at least 0 and less than the cell width. */
  readonly start: number
  /** The brick and its joint, in millimeters. A brick that passes the right edge goes on at the left one. */
  readonly length: number
}

export interface LaidBrick {
  readonly brick: BrickSize
  /** One brick and one bed joint. */
  readonly courseHeight: number
}

const MIN_HEADERS_PER_STRETCHER = 2
/** More than any real brick has. It keeps a mistyped length from filling one cell with thousands of headers. */
const MAX_HEADERS_PER_STRETCHER = 8
const HALF_HEADER_PARTS = 3
const THIRD_HEADER_PARTS = 2
/** Lengths along a course are whole parts of a header, so that halves and thirds add up exactly. */
const PARTS_PER_HEADER = 6

/** The bond with its courses as they are, laid in bricks of another size. */
export function bondAtSize(
  { courses }: Pick<BondMotif, 'courses'>,
  { brick, courseHeight }: LaidBrick,
): BondMotif {
  const stretcherModule = brick.length + brick.joint
  const headers = Math.round(stretcherModule / (brick.width + brick.joint))
  return {
    kind: 'bond',
    stretcherModule,
    headersPerStretcher: Math.min(
      Math.max(headers, MIN_HEADERS_PER_STRETCHER),
      MAX_HEADERS_PER_STRETCHER,
    ),
    courseHeight,
    jointWidth: brick.joint,
    courses,
  }
}

function unitParts(unit: BondUnit, headersPerStretcher: number): number {
  return unit === 'stretcher' ? headersPerStretcher * PARTS_PER_HEADER : PARTS_PER_HEADER
}

function stepParts(step: BondStep, headersPerStretcher: number): number {
  switch (step) {
    case 'half-stretcher':
      return headersPerStretcher * HALF_HEADER_PARTS
    case 'third-stretcher':
      return headersPerStretcher * THIRD_HEADER_PARTS
    case 'half-header':
      return HALF_HEADER_PARTS
  }
}

function courseParts({ units }: BondCourse, headersPerStretcher: number): number {
  return units.reduce((sum, unit) => sum + unitParts(unit, headersPerStretcher), 0)
}

/** The least width that every course fills with whole repeats of its unit list. */
function cellParts({ courses, headersPerStretcher }: BondMotif): number {
  return courses
    .map((course) => courseParts(course, headersPerStretcher))
    .reduce((width, parts) => (width * parts) / greatestCommonDivisor(width, parts))
}

function partsToMm(parts: number, motif: BondMotif): number {
  return (parts / unitParts('stretcher', motif.headersPerStretcher)) * motif.stretcherModule
}

/** The bricks of course `courseIndex` (0 is the bottom course of the cell) across one cell width, ordered by `start`. */
export function bondCourseBricks(motif: BondMotif, courseIndex: number): readonly BondBrick[] {
  const { headersPerStretcher } = motif
  const course = motif.courses[courseIndex]!
  const width = cellParts(motif)
  const shift = course.shift.reduce((sum, step) => sum + stepParts(step, headersPerStretcher), 0)
  const bricks: BondBrick[] = []
  let laid = 0
  while (laid < width) {
    for (const kind of course.units) {
      const parts = unitParts(kind, headersPerStretcher)
      const start = partsToMm((shift + laid) % width, motif)
      bricks.push({ kind, start, length: partsToMm(parts, motif) })
      laid += parts
    }
  }
  return bricks.sort((a, b) => a.start - b.start)
}

/** One repeat cell in millimeters: whole repeats of every course wide, one repeat of the courses high. */
export function bondCellSize(motif: BondMotif): PatternCell {
  return {
    width: partsToMm(cellParts(motif), motif),
    height: motif.courses.length * motif.courseHeight,
  }
}

/** The test for a joint, drawn at least `leastLine` (millimeters) high or wide. It repeats with the cell. */
export function bondLineTest(motif: BondMotif, leastLine: LeastLine): CellLineTest {
  const bedJointHeight = Math.max(motif.jointWidth, leastLine.height)
  const verticalJointWidth = Math.max(motif.jointWidth, leastLine.width)
  const cellWidth = bondCellSize(motif).width
  const jointStarts = motif.courses.map((_course, index) =>
    bondCourseBricks(motif, index).map(({ start }) => start),
  )
  return (xMm, yMm) => {
    const course = Math.floor(yMm / motif.courseHeight)
    if (yMm - course * motif.courseHeight < bedJointHeight) return true
    return jointStarts[positiveModulo(course, jointStarts.length)]!.some(
      (start) => positiveModulo(xMm - start, cellWidth) < verticalJointWidth,
    )
  }
}
