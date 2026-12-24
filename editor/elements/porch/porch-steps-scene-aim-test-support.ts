import { act } from '@testing-library/react'
import {
  flightAimFromScene,
  flightCandidate,
  planToWorld,
  type FlightCandidate,
  type Point,
  type Porch,
  type PorchContext,
  type SceneAim,
  type Vector3,
} from '../../../core'
import type { ScenePlacement, ScenePlacementStore } from '../../../bridge'
import { SNAP_PIXEL_TOLERANCE } from '../../plan/snap'

const EYE_ABOVE_GROUND_MM = 5000
/** One pixel covers this many millimeters at one millimeter from the eye. */
const PIXEL_SPREAD = 0.001
const SKY_EYE_HEIGHT_MM = 1600
const SKY_EYE_DISTANCE_MM = 8000

/**
 * The aim of a ray into the 3D pane that hits the ground at `planPoint`, from an eye straight above
 * it, so the plan point of the hit is the point asked for.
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
 * The aim of a ray into the 3D pane that hits nothing, from an eye at standing height east of `over`, which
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

/** What the readers below need of a mounted porch. */
interface PorchReaders {
  readonly current: () => Porch
  readonly context: () => PorchContext
  readonly scenePlacement: () => ScenePlacementStore
}

/** The aim of a ray into the 3D pane that hits the ground of the mounted porch at `point`. */
export function groundAimAt(mounted: Pick<PorchReaders, 'context'>, point: Point): SceneAim {
  return aimAtGround(point, mounted.context().gradeElevation)
}

/** The candidate the core makes for an aim in the 3D pane, with the snap radius the tool is to use. */
export function candidateForSceneAim(
  mounted: Pick<PorchReaders, 'current' | 'context'>,
  aim: SceneAim,
): FlightCandidate {
  const porch = mounted.current()
  const context = mounted.context()
  const flightAim = flightAimFromScene(aim, { porch, context, pixelRadius: SNAP_PIXEL_TOLERANCE })
  const candidate = flightCandidate(porch, flightAim, context)
  if (candidate === undefined) throw new Error('The porch has no open side with room')
  return candidate
}

/** The placement the shell hands the 3D pane now. */
export function heldPlacement(mounted: Pick<PorchReaders, 'scenePlacement'>): ScenePlacement {
  const held = mounted.scenePlacement().get()
  if (held === null) throw new Error('the 3D pane holds no placement')
  return held
}

/** The 3D pane reports an aim to the placement it holds. */
export function aimInScene(mounted: Pick<PorchReaders, 'scenePlacement'>, aim: SceneAim): void {
  act(() => heldPlacement(mounted).onAim(aim))
}

/** The ghost the 3D pane draws now: null when the held placement draws none, undefined when none is held. */
export function sceneGhost(mounted: Pick<PorchReaders, 'scenePlacement'>) {
  return mounted.scenePlacement().get()?.ghost
}
