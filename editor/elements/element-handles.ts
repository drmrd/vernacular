import type { Command, ElementRef, Point, Project } from '../../core'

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
   */
  readonly moveHandle: (gesture: HandleGesture, point: Point) => Command | undefined
  /** What is said after a key moved a handle, for example "Porch 6.00 m by 2.50 m". Absent: nothing. */
  readonly sizeSentence?: (project: Project, ref: ElementRef) => string | undefined
}
