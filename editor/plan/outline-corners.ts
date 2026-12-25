import type { Point, RoofRectangle } from '../../core'
import type { ToolFeedback } from '../tools/tool-feedback-context'
import type { ScreenPoint } from './viewport'

/** A corner of the outline being drawn, with the direction of the line it snapped to, if any. */
export interface OutlineCorner {
  readonly point: Point
  readonly along?: Point
}

/**
 * The rectangle follows the fixed direction of the tool, else the face the first corner snapped to,
 * else the second's, else the axes.
 */
export function rectangleFromCorners(
  first: OutlineCorner,
  second: OutlineCorner,
  fixedDirection?: Point,
): RoofRectangle {
  const along = fixedDirection ?? first.along ?? second.along
  return { first: first.point, second: second.point, ...(along ? { along } : {}) }
}

/** The corners of the outline being drawn and the candidate that Enter sets the next one at. */
export interface OutlineCorners {
  first(): OutlineCorner | undefined
  candidate(): Point
  /** Moves the candidate to a point and keeps the corner that the point snapped to. */
  setCandidate(point: Point, corner: OutlineCorner): void
  /** The corner the candidate keeps, or undefined while its point still has to snap. */
  candidateCorner(): OutlineCorner | undefined
  /** Rests the candidate on a corner just set, which it keeps whole. */
  setCandidateCorner(corner: OutlineCorner): void
  /** Rests the candidate on the corner under the pointer, which it keeps whole. */
  followPointer(corner: OutlineCorner): void
  /** Whether the pointer, by a move or a press, put the candidate where it is. */
  candidateFollowsPointer(): boolean
  /** Records where the pointer is, and returns whether it moved any distance to get there. */
  recordPointerAt(position: ScreenPoint): boolean
  /** Replaces the feedback with this one and the candidate. */
  show(feedback: ToolFeedback): void
  /** Moves the outline and the candidate and keeps the sentence shown, without saying it again. */
  moveOutline(outline: readonly Point[] | undefined): void
  /** Every corner set so far, in the order set. */
  all(): readonly OutlineCorner[]
  /** Appends a corner to the outline being drawn. */
  add(corner: OutlineCorner): void
  /** Takes the corner set last off the outline being drawn. */
  removeLast(): void
  /** Forgets every corner and the outline drawn from them, and shows this feedback instead. */
  drop(feedback?: ToolFeedback): void
}

/**
 * The corner Enter sets, which is where the outline ends. The corner the candidate keeps has snapped
 * already, and a second snap could give another one after a zoom, so the point snaps only when no
 * corner is kept: at first, and after a change of floor or shape.
 */
export function cornerAtCandidate(
  corners: OutlineCorners,
  snap: (point: Point) => OutlineCorner,
): OutlineCorner {
  return corners.candidateCorner() ?? snap(corners.candidate())
}

/** Says a sentence and draws the outline that goes with it, if there is one. */
export function sayWithOutline(
  corners: OutlineCorners,
  announcement: string,
  outline: readonly Point[] | undefined,
): void {
  corners.show({ announcement, ...(outline ? { outline } : {}) })
}

/** How a placement ended: the sentence for what was placed, or the reason nothing was. */
export type PlacementResult = { readonly placed: string } | { readonly refusal: string }

/**
 * Shows how a placement ended. A refusal keeps the corners and leaves the refused outline on the
 * plan. A placement drops the corners, so the next one starts a new outline.
 */
export function showPlacement(
  corners: OutlineCorners,
  result: PlacementResult,
  outline: readonly Point[] | undefined,
): void {
  if ('placed' in result) corners.drop({ announcement: result.placed, transient: true })
  else corners.show({ notice: result.refusal, ...(outline ? { outline } : {}) })
}
