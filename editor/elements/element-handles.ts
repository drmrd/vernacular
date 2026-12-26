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
   * undefined to send nothing. The plan compares the command's numbers to the length tolerance to
   * tell whether a move changed anything, so a kind whose numbers are not lengths, such as a pitch
   * in radians, must settle that first.
   */
  readonly moveHandle: (gesture: HandleGesture, point: Point) => ProjectCommand | undefined
  /**
   * The point moved onto each line of the element itself that the handle can come level with. A
   * drag catches on such a line, and a key press goes on to it over a range that the rules refuse.
   * Absent: the element has no such lines.
   */
  readonly levelPoints?: (gesture: HandleGesture, point: Point) => readonly Point[]
  /**
   * The id of the handle of the line of the element that runs through the point, or else nearest to
   * it. A move can take its own handle away, such as when two edges become one, and the focus then
   * goes there. Absent: the moves of the element take no handle away.
   */
  readonly handleAt?: (project: Project, ref: ElementRef, point: Point) => string | undefined
  /**
   * Why `moveHandle` gives no command for the point, for example "A porch cannot stand inside the
   * house". Absent, or undefined for the point: the plan says nothing.
   */
  readonly refusalSentence?: (gesture: HandleGesture, point: Point) => string | undefined
  /** What is said after a key moved a handle, for example "Porch 6.00 m by 2.50 m". Absent: nothing. */
  readonly sizeSentence?: (project: Project, ref: ElementRef) => string | undefined
}
