import * as THREE from 'three'

import {
  distanceToRunRectangle,
  fadeAmount,
  planToWorld,
  type ExteriorWall,
  type RunRectangle,
  type Vector3,
} from '../../core'

/** The length camera distances are read against: the diagonal of the framed box. */
export interface DistanceScale {
  diagonal: number
}

/** The upright rectangle of a run: its plan line in world space over the height of its meshes. */
export function runRectangle(line: ExteriorWall['line'], meshes: THREE.Mesh[]): RunRectangle {
  const bounds = new THREE.Box3()
  for (const mesh of meshes) {
    bounds.expandByObject(mesh)
  }
  return {
    line: { from: planToWorld(line.from, 0), to: planToWorld(line.to, 0) },
    yMin: bounds.min.y,
    yMax: bounds.max.y,
  }
}

/** A camera position in world space. Its height is read only to measure a distance. */
export interface FadeCamera {
  x: number
  y?: number
  z: number
}

/** What a fade is judged from. A distance scale needs a camera with a height to measure from. */
export type FadeView =
  | [camera: FadeCamera, scale?: undefined]
  | [camera: Vector3, scale: DistanceScale]

/** A run as far as its distance goes: its rectangle, or no line and so nothing to measure to. */
export type MeasurableRun = RunRectangle | { line?: undefined }

/** A fade target as far as its amount goes: the runs whose distances decide it. */
type MeasuredTarget =
  | ({ kind: 'wall' } & RunRectangle)
  | { kind: 'held-fill' }
  | { kind: 'conditional-fill'; incidentFacings: MeasurableRun[] }

/**
 * How far a target the camera faces fades, from 0 to 1. A wall takes the amount of its
 * distance to the camera, and a conditional fill the smallest amount among its incident runs.
 * A held fill, a run with no line, or any target with no distance scale given, fades fully.
 */
export function facingTargetFadeAmount(
  target: MeasuredTarget,
  ...[camera, scale]: FadeView
): number {
  if (scale === undefined || target.kind === 'held-fill') {
    return 1
  }
  const runs = target.kind === 'wall' ? [target] : target.incidentFacings
  const amounts = runs.map((run) =>
    run.line === undefined ? 1 : fadeAmount(distanceToRunRectangle(camera, run), scale.diagonal),
  )
  return Math.min(...amounts)
}
