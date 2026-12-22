import { planToWorld, type Point, type SceneAim, type Vector3 } from '../../../core'

const EYE_ABOVE_GROUND_MM = 5000
/** One pixel covers this many millimeters at one millimeter from the eye. */
const PIXEL_SPREAD = 0.001
const SKY_EYE_HEIGHT_MM = 1600
const SKY_EYE_DISTANCE_MM = 8000

/**
 * The aim of a pointer ray that hits the ground at `planPoint`, from an eye straight above it, so
 * the plan point of the hit is the point asked for.
 */
export function aimAtGround(planPoint: Point, gradeElevationMm: number): SceneAim {
  const hit = planToWorld(planPoint, gradeElevationMm)
  return {
    origin: { ...hit, y: hit.y + EYE_ABOVE_GROUND_MM },
    direction: { x: 0, y: -1, z: 0 },
    hit: { point: hit, distance: EYE_ABOVE_GROUND_MM },
    pixelSpread: PIXEL_SPREAD,
  }
}

/**
 * The aim of a pointer ray that hits nothing, from an eye at standing height east of `over`, which
 * looks west along `direction` (its x is kept negative, so the ray runs toward the porch). A level
 * or rising direction floats the aim above the grade.
 */
export function aimAtSky(over: Point, direction: Vector3): SceneAim {
  const length = Math.hypot(direction.x, direction.y, direction.z)
  return {
    origin: planToWorld({ x: over.x + SKY_EYE_DISTANCE_MM, y: over.y }, SKY_EYE_HEIGHT_MM),
    direction: {
      x: -Math.abs(direction.x) / length,
      y: direction.y / length,
      z: direction.z / length,
    },
    pixelSpread: PIXEL_SPREAD,
  }
}
