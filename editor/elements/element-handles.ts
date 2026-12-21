import type { ProjectCommand, ElementRef, Point, Project } from '../../core'

export interface ElementHandle {
  readonly id: string
  readonly point: Point
  /** The proxy's name, for example "Northeast corner". */
  readonly label: string
}

export interface HandleGesture {
  /** The project as it stood when the gesture began. */
  readonly project: Project
  readonly ref: ElementRef
  readonly handleId: string
}

export interface ElementHandles {
  readonly handlesOf: (project: Project, ref: ElementRef) => readonly ElementHandle[]
  /**
   * The command that puts the handle at the point, built from the element at the gesture's start;
   * undefined to send nothing. Each command must coalesce with the one before it in the same gesture.
   * The plan compares the command's numbers to the length tolerance to tell whether a move changed
   * anything, so a kind whose numbers are not lengths, such as a pitch in radians, must settle that first.
   */
  readonly moveHandle: (gesture: HandleGesture, point: Point) => ProjectCommand | undefined
  /**
   * Why `moveHandle` gives no command for the point, for example "A porch cannot stand inside the
   * house". Absent, or undefined for the point: the plan says nothing.
   */
  readonly refusalSentence?: (gesture: HandleGesture, point: Point) => string | undefined
  /** What is said after a key moved a handle, for example "Porch 6.00 m by 2.50 m". Absent: nothing. */
  readonly sizeSentence?: (project: Project, ref: ElementRef) => string | undefined
}
