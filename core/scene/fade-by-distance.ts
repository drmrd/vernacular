import type { Bounds3, Vector3 } from './vector3'

/**
 * A try-out of the near-wall fade by the camera's distance (issue #744). This module is
 * the pure rule: given the settings and what the camera sees of one exterior run, how far
 * the run fades, from 0 (solid) to 1 (today's faded opacity). It reads no Three.js and
 * no React; the engine applies the amount to the materials each frame.
 */

/** What the camera's distance is measured to. */
export type FadeMeasure = 'run' | 'building' | 'orbit-target'

/** Whether the shape's numbers are metres or multiples of the building's diagonal. */
export type FadeScale = 'absolute' | 'relative'

/**
 * How the fade follows the distance. A threshold fades a run fully at `at` or closer and
 * leaves it solid beyond. A range fades it fully at `near` or closer, leaves it solid at
 * `far` or beyond, and changes the opacity in a straight line in between. A range whose
 * `far` is not beyond its `near` acts as a threshold at `near`.
 */
export type FadeShape =
  | { kind: 'threshold'; at: number }
  | { kind: 'range'; near: number; far: number }

/**
 * How the distance combines with today's direction rule (ADR-0086): the direction alone,
 * the distance alone, or both, so a run fades only when it faces the camera and the camera
 * is close enough.
 */
export type FadeCombination = 'direction' | 'distance' | 'direction-and-distance'

/** The settings of the fade by distance. */
export interface DistanceFadeRule {
  measure: FadeMeasure
  scale: FadeScale
  shape: FadeShape
  combination: FadeCombination
}

/** What the rule reads about one run in one frame. */
export interface DistanceFadeView {
  /** The camera's distance in the rule's measure, in millimetres. */
  distanceMm: number
  /** The diagonal of the building's bounds, in millimetres, for a relative scale. */
  diagonalMm: number
  /** True when the camera is on the run's outside (today's direction rule). */
  facesCamera: boolean
}

/** The geometry each measure reads, in world millimetres. */
export interface DistanceFadeGeometry {
  run: Bounds3
  building: Bounds3 | null
  orbitTarget: Vector3 | null
}

const MM_PER_METRE = 1000

/**
 * A run counts as faded for a click (the click passes through it, issue #730) once it is
 * at least this far along from solid to faded. With a threshold every run is at 0 or 1, so
 * this only matters for a range.
 */
export const CLICK_THROUGH_AMOUNT = 0.5

/** The opacity of a faded run today (ADR-0086). Kept equal to the engine's constant. */
export const TODAY_FADED_OPACITY = 0.1

/** One of the shape's numbers, in the rule's scale, as millimetres. */
function toMillimetres(value: number, scale: FadeScale, diagonalMm: number): number {
  return scale === 'absolute' ? value * MM_PER_METRE : value * diagonalMm
}

/** How far the shape fades a run at `distanceMm`, from 0 (solid) to 1 (faded). */
function shapeAmount(rule: DistanceFadeRule, distanceMm: number, diagonalMm: number): number {
  const { shape, scale } = rule
  if (shape.kind === 'threshold') {
    return distanceMm <= toMillimetres(shape.at, scale, diagonalMm) ? 1 : 0
  }
  const nearMm = toMillimetres(shape.near, scale, diagonalMm)
  const farMm = toMillimetres(shape.far, scale, diagonalMm)
  if (distanceMm <= nearMm) return 1
  if (distanceMm >= farMm) return 0
  return (farMm - distanceMm) / (farMm - nearMm)
}

/**
 * How far one run fades this frame: 0 leaves it solid, 1 takes it to today's faded
 * opacity, and a value between mixes the two. "Direction only" is today's rule and ignores
 * the distance; "distance only" ignores the direction; "direction and distance" fades a
 * run only when it faces the camera, and then by the distance.
 */
export function fadeAmount(rule: DistanceFadeRule, view: DistanceFadeView): number {
  if (rule.combination === 'direction') {
    return view.facesCamera ? 1 : 0
  }
  if (rule.combination === 'direction-and-distance' && !view.facesCamera) {
    return 0
  }
  return shapeAmount(rule, view.distanceMm, view.diagonalMm)
}

/** The opacity a run with `solidOpacity` shows at `amount`: solid at 0, faded at 1. */
export function opacityAtAmount(amount: number, solidOpacity: number): number {
  if (amount <= 0) return solidOpacity
  if (amount >= 1) return TODAY_FADED_OPACITY
  return solidOpacity + (TODAY_FADED_OPACITY - solidOpacity) * amount
}

/** True when a click passes through a run at `amount` (see CLICK_THROUGH_AMOUNT). */
export function clickPassesThrough(amount: number): boolean {
  return amount >= CLICK_THROUGH_AMOUNT
}

/** The straight-line distance from `point` to the nearest point of `box` (0 inside it). */
export function distanceToBoundsMm(point: Vector3, box: Bounds3): number {
  const dx = Math.max(box.min.x - point.x, 0, point.x - box.max.x)
  const dy = Math.max(box.min.y - point.y, 0, point.y - box.max.y)
  const dz = Math.max(box.min.z - point.z, 0, point.z - box.max.z)
  return Math.hypot(dx, dy, dz)
}

/** The straight-line distance between two points. */
export function distanceBetweenMm(a: Vector3, b: Vector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

/** The length of the diagonal of `box`, or 0 when there is no box. */
export function boundsDiagonalMm(box: Bounds3 | null): number {
  if (box === null) return 0
  return Math.hypot(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z)
}

/**
 * The camera's distance in `measure`: to the nearest point of the run's own box, to the
 * nearest point of the building's box, or to the orbit target. A missing building box or
 * orbit target reads as infinitely far, so the distance alone never fades a run then.
 */
export function measuredDistanceMm(
  measure: FadeMeasure,
  camera: Vector3,
  geometry: DistanceFadeGeometry,
): number {
  if (measure === 'run') return distanceToBoundsMm(camera, geometry.run)
  if (measure === 'building') {
    return geometry.building === null
      ? Number.POSITIVE_INFINITY
      : distanceToBoundsMm(camera, geometry.building)
  }
  return geometry.orbitTarget === null
    ? Number.POSITIVE_INFINITY
    : distanceBetweenMm(camera, geometry.orbitTarget)
}

/** The combination as the settings line writes it. */
function combinationWord(combination: FadeCombination): string {
  return combination === 'direction-and-distance' ? 'direction+distance' : combination
}

/** One of the shape's numbers with its unit, for the settings line. */
function withUnit(value: number, scale: FadeScale): string {
  return scale === 'absolute' ? `${value} m` : `${value} diagonals`
}

/**
 * The settings in one compact line that can be read out or copied, for example
 * `measure=run absolute, shape=range 6 m to 12 m, combine=direction+distance,
 * click-through at amount 0.5 (opacity 0.55 or less)`.
 */
export function describeDistanceFadeRule(rule: DistanceFadeRule): string {
  const shape =
    rule.shape.kind === 'threshold'
      ? `threshold ${withUnit(rule.shape.at, rule.scale)}`
      : `range ${withUnit(rule.shape.near, rule.scale)} to ${withUnit(rule.shape.far, rule.scale)}`
  const clickOpacity = opacityAtAmount(CLICK_THROUGH_AMOUNT, 1).toFixed(2)
  return [
    `measure=${rule.measure} ${rule.scale}`,
    `shape=${shape}`,
    `combine=${combinationWord(rule.combination)}`,
    `click-through at amount ${CLICK_THROUGH_AMOUNT} (opacity ${clickOpacity} or less)`,
  ].join(', ')
}
