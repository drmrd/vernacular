import type { Camera } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import type { Vector3 } from '../../core'

/** Zoom and pan never work as if the pivot were nearer than this, so they still move the view beside it. */
export const LEAST_WORKING_DISTANCE_MM = 2000

/** A zoom in keeps the camera this far behind the pivot, and moves the pivot ahead when it must. */
export const LEAST_PIVOT_DISTANCE_MM = 1

/** The share of the distance that rounding can change; the slowest scroll changes far more. */
const ROUNDING_SHARE = 1e-9

/** The orbit controls of three, with a zoom and a pan that do not stall near the pivot (ADR-0330). */
class NearPivotOrbitControls extends OrbitControls {
  // The base constructor calls this method, so it must not read a field of this class.
  override update(deltaTime?: number | null): boolean {
    const before = this.object.position.distanceTo(this.target)
    const changed = super.update(deltaTime)
    const after = this.object.position.distanceTo(this.target)
    const zoomed = Math.abs(after - before) > before * ROUNDING_SHARE
    if (zoomed && before < LEAST_WORKING_DISTANCE_MM) {
      this.placeAt(before + (after / before - 1) * LEAST_WORKING_DISTANCE_MM)
      super.update()
    }
    const distance = this.object.position.distanceTo(this.target)
    this.panSpeed = Math.max(1, LEAST_WORKING_DISTANCE_MM / distance)
    return changed
  }

  /** Puts the camera at `distance` from the pivot on their line, and moves the pivot ahead if that is too near. */
  private placeAt(distance: number): void {
    const { position } = this.object
    const back = position.clone().sub(this.target).normalize()
    const kept = Math.max(distance, LEAST_PIVOT_DISTANCE_MM)
    this.target.addScaledVector(back, distance - kept)
    position.copy(this.target).addScaledVector(back, kept)
  }
}

/**
 * Camera-navigation facade over three's OrbitControls. It exposes only the plain
 * methods the bridge layer needs and accepts a core Vector3 target, so callers can
 * drive orbit/pan/zoom without importing three themselves (rules.md rule 1).
 */
export interface OrbitController {
  setTarget(target: Vector3): void
  /** The point the camera orbits around and pans with, as a plain core value (a copy). */
  getTarget(): Vector3
  setEnabled(enabled: boolean): void
  update(): void
  /** Calls `listener` when the controls move the camera. Returns a function that stops listening. */
  onChange(listener: () => void): () => void
  dispose(): void
}

/**
 * Builds an OrbitController bound to the given camera and DOM element, with rotate,
 * pan, and zoom enabled. The returned object hides the underlying three controls.
 */
export function createOrbitController(camera: Camera, domElement: HTMLElement): OrbitController {
  const controls = new NearPivotOrbitControls(camera, domElement)
  controls.enableRotate = true
  controls.enablePan = true
  controls.enableZoom = true

  return {
    setTarget(target) {
      controls.target.set(target.x, target.y, target.z)
      controls.update()
    },
    getTarget() {
      return { x: controls.target.x, y: controls.target.y, z: controls.target.z }
    },
    setEnabled(enabled) {
      controls.enabled = enabled
    },
    update() {
      controls.update()
    },
    onChange(listener) {
      controls.addEventListener('change', listener)
      return () => controls.removeEventListener('change', listener)
    },
    dispose() {
      controls.dispose()
    },
  }
}
