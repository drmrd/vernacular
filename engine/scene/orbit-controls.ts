import type { Camera } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import type { Vector3 } from '../../core'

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
  const controls = new OrbitControls(camera, domElement)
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
