import type { PatternMotif } from './pattern-motif'

export type CoursesMotif = Extract<PatternMotif, { kind: 'courses' }>

const COURSES_PER_CELL = 2

/** One repeat cell in millimeters: one unit wide, two courses high. */
export function coursesCellSize(motif: CoursesMotif): { width: number; height: number } {
  return { width: motif.unitWidth, height: COURSES_PER_CELL * motif.courseHeight }
}

/** Whether a point (millimeters, from the cell's bottom-left) lies on a joint. */
export function isCoursesLine(motif: CoursesMotif): (xMm: number, yMm: number) => boolean {
  return (xMm, yMm) => {
    const course = Math.floor(yMm / motif.courseHeight)
    const heightInCourse = yMm - course * motif.courseHeight
    if (heightInCourse < motif.jointWidth) return true
    const offset = course * motif.stagger * motif.unitWidth
    const distanceFromJoint =
      (((xMm - offset) % motif.unitWidth) + motif.unitWidth) % motif.unitWidth
    return distanceFromJoint < motif.jointWidth
  }
}
