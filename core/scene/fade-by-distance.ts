import type { Vector3 } from './vector3'

/** Fraction of the framed box diagonal at and beyond which a run does not fade (ADR-0220). */
export const FADE_START_DIAGONALS = 0.35

/** Fraction of the framed box diagonal at and inside which a run fades fully (ADR-0220). */
export const FADE_FULL_DIAGONALS = 0.2

/** A point on the ground plane, in Three.js world millimeters. */
interface GroundPoint {
  x: number
  z: number
}

/** The upright rectangle of a wall run: its ground line and the height range it covers. */
export interface RunRectangle {
  line: { from: GroundPoint; to: GroundPoint }
  yMin: number
  yMax: number
}

function clampToUnit(value: number): number {
  return Math.min(Math.max(value, 0), 1)
}

/**
 * How far a run fades, from 0 (not at all) to 1 (fully), for a camera `distanceMm` from it.
 * The distance is read as a fraction of the framed box diagonal; a diagonal of 0 or less gives 0.
 */
export function fadeAmount(distanceMm: number, diagonalMm: number): number {
  if (diagonalMm <= 0) {
    return 0
  }
  const diagonals = distanceMm / diagonalMm
  return clampToUnit(
    (FADE_START_DIAGONALS - diagonals) / (FADE_START_DIAGONALS - FADE_FULL_DIAGONALS),
  )
}

/** The distance in millimeters from the camera to the nearest point of a run's rectangle. */
export function distanceToRunRectangle(camera: Vector3, run: RunRectangle): number {
  const { from, to } = run.line
  const alongX = to.x - from.x
  const alongZ = to.z - from.z
  const projection = (camera.x - from.x) * alongX + (camera.z - from.z) * alongZ
  const lengthSquared = alongX * alongX + alongZ * alongZ
  const fraction = lengthSquared === 0 ? 0 : clampToUnit(projection / lengthSquared)
  const heightGap = Math.max(run.yMin - camera.y, camera.y - run.yMax, 0)
  return Math.hypot(
    camera.x - (from.x + alongX * fraction),
    heightGap,
    camera.z - (from.z + alongZ * fraction),
  )
}
