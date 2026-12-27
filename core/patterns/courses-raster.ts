import { positiveModulo } from '../arithmetic/remainders'
import type { CellLineTest, LeastLine, PatternCell, PatternMotif } from './pattern-motif'

export type CoursesMotif = Extract<PatternMotif, { kind: 'courses' }>

const COURSES_PER_CELL = 2

/** One repeat cell in millimeters: one unit wide, two courses high. */
export function coursesCellSize(motif: CoursesMotif): PatternCell {
  return { width: motif.unitWidth, height: COURSES_PER_CELL * motif.courseHeight }
}

/** The test for a joint, drawn at least `leastLine` (millimeters) high or wide. */
export function coursesLineTest(motif: CoursesMotif, leastLine: LeastLine): CellLineTest {
  const courseJointHeight = Math.max(motif.jointWidth, leastLine.height)
  const endJointWidth = Math.max(motif.jointWidth, leastLine.width)
  return (xMm, yMm) => {
    const course = Math.floor(yMm / motif.courseHeight)
    const heightInCourse = yMm - course * motif.courseHeight
    if (heightInCourse < courseJointHeight) return true
    const offset = course * motif.stagger * motif.unitWidth
    const distanceFromJoint = positiveModulo(xMm - offset, motif.unitWidth)
    return distanceFromJoint < endJointWidth
  }
}
