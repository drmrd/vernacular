import { polygonCentroid } from '../geometry/polygon'
import type { Porch } from '../model/porch'
import { planToWorld, worldToPlan } from '../scene/plan-to-world'
import type { SceneAim } from '../scene/scene-aim'
import type { Vector3 } from '../scene/vector3'
import type { FlightAim } from './flight-candidate'
import type { PorchContext } from './porch-levels'

/** The nearest a ray that hits nothing floats its anchor in front of the eye. */
export const FLOAT_MIN_DISTANCE_MM = 2000

/** What turns a pointer ray in the 3D pane into an aim at a new flight of porch steps. */
export interface SceneAimSetting {
  readonly porch: Porch
  readonly context: PorchContext
  /** The snap radius in screen pixels. */
  readonly pixelRadius: number
}

function distanceBetween(a: Vector3, b: Vector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

function pointOnRay(aim: SceneAim, distance: number): Vector3 {
  return {
    x: aim.origin.x + aim.direction.x * distance,
    y: aim.origin.y + aim.direction.y * distance,
    z: aim.origin.z + aim.direction.z * distance,
  }
}

/**
 * The mean of the deck's outline corners at the deck top (the floor elevation less the deck drop),
 * in world millimeters: a rough middle that sets only the float distance.
 */
function deckMiddle({ porch, context }: SceneAimSetting): Vector3 {
  const middle = polygonCentroid(porch.outline.map((edge) => edge.start))
  return planToWorld(middle, context.floor.elevation - porch.deckDrop)
}

/** The hit, or else the point on the ray as far out as the deck, and at least the minimum. */
function rawAnchor(aim: SceneAim, setting: SceneAimSetting): Vector3 {
  if (aim.hit) return aim.hit.point
  const floatDistance = Math.max(
    FLOAT_MIN_DISTANCE_MM,
    distanceBetween(aim.origin, deckMiddle(setting)),
  )
  return pointOnRay(aim, floatDistance)
}

/**
 * The anchor, moved up to the grade when it lies below the grade: along the ray when the ray meets
 * the grade ahead of the eye, and straight down otherwise.
 */
function anchorAboveGrade(aim: SceneAim, setting: SceneAimSetting): Vector3 {
  const anchor = rawAnchor(aim, setting)
  const grade = setting.context.gradeElevation
  if (anchor.y >= grade) return anchor
  const gradeDistance = (grade - aim.origin.y) / aim.direction.y
  if (!(gradeDistance > 0 && Number.isFinite(gradeDistance))) return { ...anchor, y: grade }
  return pointOnRay(aim, gradeDistance)
}

/**
 * The aim of a pointer ray in the 3D pane: the plan point of what the ray hits, or of a point
 * floating in front of the eye, never below the grade. Its lift is its height above the grade, and
 * its snap radius covers the pixel radius on screen at its distance from the eye.
 */
export function flightAimFromScene(aim: SceneAim, setting: SceneAimSetting): FlightAim {
  const anchor = anchorAboveGrade(aim, setting)
  return {
    point: worldToPlan(anchor),
    snapRadiusMm: setting.pixelRadius * aim.pixelSpread * distanceBetween(aim.origin, anchor),
    lift: anchor.y - setting.context.gradeElevation,
  }
}
