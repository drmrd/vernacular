import type { Point, UnderlayPlacement } from '../../core'
import type { PreviewSegment } from './draw-plan'

export type CalibrationToolState =
  | { phase: 'idle' }
  /** `start` is in pixels of the image, not in plan millimeters. */
  | { phase: 'measuring'; start: Point }

export const IDLE_CALIBRATION_TOOL: CalibrationToolState = { phase: 'idle' }

// Rotation is still fixed at 0 (ADR-0037), so each conversion is an offset and a scale.

/** The pixel of the image that a point of the plan is on. */
export function worldToPixel(world: Point, placement: UnderlayPlacement): Point {
  return {
    x: (world.x - placement.offset.x) / placement.millimetersPerPixel,
    y: (world.y - placement.offset.y) / placement.millimetersPerPixel,
  }
}

/** The point of the plan where a pixel of the image is. */
export function pixelToWorld(pixel: Point, placement: UnderlayPlacement): Point {
  return {
    x: placement.offset.x + pixel.x * placement.millimetersPerPixel,
    y: placement.offset.y + pixel.y * placement.millimetersPerPixel,
  }
}

export interface CalibrationToolResult {
  state: CalibrationToolState
  segment?: PreviewSegment
}

// Exact equality is intentional: a zero-length measurement only arises from clicking the
// same point twice, which maps to identical pixels. Snap tolerance is later.
function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y
}

/** `point` is in pixels of the image. A `segment` in the result is in pixels too. */
export function advanceCalibrationTool(
  state: CalibrationToolState,
  point: Point,
): CalibrationToolResult {
  if (state.phase === 'idle') {
    return { state: { phase: 'measuring', start: point } }
  }
  if (samePoint(state.start, point)) {
    return { state: IDLE_CALIBRATION_TOOL }
  }
  return { state: IDLE_CALIBRATION_TOOL, segment: { start: state.start, end: point } }
}

/** The line on the plan, in plan millimeters: from where the first pixel is now to the pointer. */
export function calibrationPreviewSegment(
  state: CalibrationToolState,
  pointer: Point,
  placement: UnderlayPlacement | undefined,
): PreviewSegment | undefined {
  return state.phase === 'measuring' && placement
    ? { start: pixelToWorld(state.start, placement), end: pointer }
    : undefined
}
