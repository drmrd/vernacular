import {
  boundsDiagonalMm,
  clickPassesThrough,
  fadeAmount,
  measuredDistanceMm,
  opacityAtAmount,
  type Bounds3,
  type DistanceFadeGeometry,
  type DistanceFadeRule,
  type Vector3,
} from '../../core'

import { isMaterialFaded, markFadedForPicking } from './faded-for-picking'
import {
  cameraFacesWallOutside,
  hasConditionalFade,
  type FadeMaterial,
  type NearWallTarget,
  type WallFacing,
} from './near-wall-transparency'

/**
 * The per-frame use of the fade by distance (issue #744, a try-out). Each frame it works
 * out one fade amount per target from the pure rule in core and writes it to the target's
 * materials: openings, attached furniture, and junction fills keep following their run, so
 * with a smooth range they take the same opacity as the run. It allocates nothing per run.
 */

/** What the per-frame update reads besides the targets. */
export interface DistanceFadeInputs {
  rule: DistanceFadeRule
  camera: Vector3
  building: Bounds3 | null
  orbitTarget: Vector3 | null
}

/** What the fade by distance shows this frame, read back off the materials themselves. */
export interface DistanceFadeReadout {
  /** The camera's distance in the rule's measure; for the run measure, to the nearest run. */
  distanceMm: number
  /** The diagonal of the building's bounds. */
  diagonalMm: number
  /** The number of exterior runs (wall targets, not junction fills). */
  runCount: number
  /** The runs that are drawn below their solid opacity. */
  fadedRunCount: number
  /** The runs a click passes through. */
  clickThroughRunCount: number
  /** The distance to the nearest run, whatever the measure. */
  nearestRunDistanceMm: number
  /** The opacity the nearest run's wall material is drawn with now. */
  nearestRunOpacity: number
}

/** A readout before the first frame. */
export function createDistanceFadeReadout(): DistanceFadeReadout {
  return {
    distanceMm: Number.POSITIVE_INFINITY,
    diagonalMm: 0,
    runCount: 0,
    fadedRunCount: 0,
    clickThroughRunCount: 0,
    nearestRunDistanceMm: Number.POSITIVE_INFINITY,
    nearestRunOpacity: 1,
  }
}

/** One geometry object reused for every measurement, so a frame allocates nothing per run. */
const scratch: DistanceFadeGeometry = {
  run: { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } },
  building: null,
  orbitTarget: null,
}

const FAR_AWAY: Bounds3 = {
  min: { x: Number.POSITIVE_INFINITY, y: 0, z: 0 },
  max: { x: Number.POSITIVE_INFINITY, y: 0, z: 0 },
}

/** The camera's distance in the rule's measure, for the run whose box is `runBox`. */
function distanceFor(inputs: DistanceFadeInputs, runBox: Bounds3 | undefined): number {
  scratch.run = runBox ?? FAR_AWAY
  scratch.building = inputs.building
  scratch.orbitTarget = inputs.orbitTarget
  return measuredDistanceMm(inputs.rule.measure, inputs.camera, scratch)
}

/** What every run reads alike in one frame: the inputs and the building's diagonal. */
interface FrameContext {
  inputs: DistanceFadeInputs
  diagonalMm: number
}

/** How far one run fades this frame. */
function facingAmount(
  { inputs, diagonalMm }: FrameContext,
  facing: Pick<WallFacing, 'point' | 'outwardNormal'>,
  runBox: Bounds3 | undefined,
): number {
  return fadeAmount(inputs.rule, {
    distanceMm: distanceFor(inputs, runBox),
    diagonalMm,
    facesCamera: cameraFacesWallOutside(inputs.camera, facing.point, facing.outwardNormal),
  })
}

/**
 * How far a target fades. A wall target follows its own run. A conditional junction fill
 * (ADR-0140) fades no further than the least faded of its incident runs, which with
 * today's rule is "fades once every incident run fades". A fill with neither (an
 * unconditional-hold fill, or one whose runs are not built) never fades.
 */
function targetAmount(target: NearWallTarget, context: FrameContext): number {
  if (hasConditionalFade(target)) {
    let amount = 1
    for (const facing of target.incidentFacings) {
      amount = Math.min(amount, facingAmount(context, facing, facing.bounds))
    }
    return amount
  }
  if (target.runBounds === undefined) return 0
  return facingAmount(context, target, target.runBounds)
}

/**
 * Writes `amount` to one material: the opacity between solid and faded, the depth write
 * off while it is at all see-through, and the picking flag from the click-through rule, so
 * the pickers read the state the renderer draws.
 */
function applyFadeAmount({ material, baseline }: FadeMaterial, amount: number): void {
  const fade = amount > 0
  material.transparent = fade ? true : baseline.transparent
  material.opacity = opacityAtAmount(amount, baseline.opacity)
  material.depthWrite = fade ? false : baseline.depthWrite
  markFadedForPicking(material, clickPassesThrough(amount))
}

/** Fades every target by the rule, from the camera and the building's box. */
export function updateNearWallTransparencyByDistance(
  targets: NearWallTarget[],
  inputs: DistanceFadeInputs,
): void {
  const context: FrameContext = { inputs, diagonalMm: boundsDiagonalMm(inputs.building) }
  for (const target of targets) {
    const amount = targetAmount(target, context)
    for (const record of target.materials) {
      applyFadeAmount(record, record.holdOpaque === true ? 0 : amount)
    }
  }
}

/** The camera distance the readout shows for the rule's measure. */
function readoutDistance(inputs: DistanceFadeInputs, nearestRunMm: number): number {
  return inputs.rule.measure === 'run' ? nearestRunMm : distanceFor(inputs, undefined)
}

/**
 * Fills `readout` from the targets as they are drawn now: the distances from the camera,
 * and, read off each run's first material, whether it is faded and whether a click passes
 * through it. It writes no material, so it reports the fade standing down too.
 */
export function readNearWallDistanceFade(
  targets: NearWallTarget[],
  inputs: DistanceFadeInputs,
  readout: DistanceFadeReadout,
): void {
  let runCount = 0
  let faded = 0
  let clickThrough = 0
  let nearestMm = Number.POSITIVE_INFINITY
  let nearestOpacity = 1
  for (const target of targets) {
    const first = target.materials[0]
    if (target.runBounds === undefined || first === undefined) continue
    runCount += 1
    if (first.material.opacity < first.baseline.opacity) faded += 1
    if (isMaterialFaded(first.material)) clickThrough += 1
    scratch.run = target.runBounds
    const runMm = measuredDistanceMm('run', inputs.camera, scratch)
    if (runMm < nearestMm) {
      nearestMm = runMm
      nearestOpacity = first.material.opacity
    }
  }
  readout.diagonalMm = boundsDiagonalMm(inputs.building)
  readout.distanceMm = readoutDistance(inputs, nearestMm)
  readout.runCount = runCount
  readout.fadedRunCount = faded
  readout.clickThroughRunCount = clickThrough
  readout.nearestRunDistanceMm = nearestMm
  readout.nearestRunOpacity = nearestOpacity
}
