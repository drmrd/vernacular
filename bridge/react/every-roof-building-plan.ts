import type { Point } from '../../core'
import { HARNESS_WALL_THICKNESS_MM } from './harness-wall-runs'

// The measurements that more than one part of the `every-roof-building` scene reads, in plan
// millimeters. Every wall is 200 mm thick with its center line 100 mm inside its outer face, so the
// outer faces of the building stand on round numbers.

export const FACE_INSET_MM = HARNESS_WALL_THICKNESS_MM / 2

export const MAIN_WIDTH_MM = 10_000
export const MAIN_DEPTH_MM = 7000
export const WING_FAR_MM = 14_000
export const WING_DEPTH_MM = 5000

export const NEAR_MM = FACE_INSET_MM
export const MAIN_FAR_X_MM = MAIN_WIDTH_MM - FACE_INSET_MM
export const MAIN_FAR_Y_MM = MAIN_DEPTH_MM - FACE_INSET_MM

/** The center lines of the main block on both stories: front, east, back, and west. */
export const MAIN_OUTLINE: readonly Point[] = [
  { x: NEAR_MM, y: NEAR_MM },
  { x: MAIN_FAR_X_MM, y: NEAR_MM },
  { x: MAIN_FAR_X_MM, y: MAIN_FAR_Y_MM },
  { x: NEAR_MM, y: MAIN_FAR_Y_MM },
]
