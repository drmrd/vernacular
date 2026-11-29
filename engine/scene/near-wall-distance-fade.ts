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

/** A fade target as far as its amount goes: only a wall run has a rectangle to measure to. */
type MeasuredTarget = ({ kind: 'wall' } & RunRectangle) | { kind: 'held-fill' | 'conditional-fill' }

/**
 * How far a target the camera faces fades, from 0 to 1. A wall takes the amount of its
 * distance to the camera. A fill, or any target with no distance scale given, fades fully.
 */
export function facingTargetFadeAmount(
  target: MeasuredTarget,
  ...[camera, scale]: FadeView
): number {
  return target.kind === 'wall' && scale !== undefined
    ? fadeAmount(distanceToRunRectangle(camera, target), scale.diagonal)
    : 1
}
