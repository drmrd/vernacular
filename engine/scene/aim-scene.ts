import * as THREE from 'three'

import type { SceneAim, Vector3 } from '../../core'

import { decidingSceneHit, type ScenePickAt } from './pick-scene'

/** What the aim needs: a pick request whose camera is a perspective one, and the viewport height. */
export interface SceneAimAt extends ScenePickAt {
  /**
   * Perspective only: the pixel spread and the eye at the ray origin hold for no other projection.
   */
  readonly camera: THREE.PerspectiveCamera
  /** The height of the viewport in screen pixels. */
  readonly viewportHeightPx: number
}

function plainVector({ x, y, z }: THREE.Vector3): Vector3 {
  return { x, y, z }
}

/**
 * Millimeters one screen pixel covers at one millimeter from the eye: the view's height at that
 * distance, `2 * tan(fov / 2)`, over the viewport height. The projection's vertical scale is
 * `1 / tan(fov / 2)` times the zoom, so this holds for a perspective camera only.
 */
function pixelSpreadOf(camera: THREE.PerspectiveCamera, viewportHeightPx: number): number {
  const verticalScale = camera.projectionMatrix.elements[5]!
  return 2 / (verticalScale * viewportHeightPx)
}

/**
 * Where a pointer ray lands in the scene, as plain data: the ray through `ndc` and the hit a click
 * there would decide on, with the same filter and ground tie as `pickSceneAt`.
 */
export function aimSceneAt({
  raycaster,
  camera,
  root,
  ndc,
  viewportHeightPx,
}: SceneAimAt): SceneAim {
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera)
  const hit = decidingSceneHit(raycaster, root)
  const aim: SceneAim = {
    origin: plainVector(raycaster.ray.origin),
    direction: plainVector(raycaster.ray.direction),
    pixelSpread: pixelSpreadOf(camera, viewportHeightPx),
  }
  return hit === undefined
    ? aim
    : { ...aim, hit: { point: plainVector(hit.point), distance: hit.distance } }
}
