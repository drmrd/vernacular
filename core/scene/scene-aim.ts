import type { Vector3 } from './vector3'

/** A pointer ray into the 3D pane and what it hits. */
export interface SceneAim {
  /** The eye, in world millimeters. */
  readonly origin: Vector3
  /** The unit direction of the ray through the pointer. */
  readonly direction: Vector3
  /** The deciding hit of the ray on the scene, absent when it hits nothing. */
  readonly hit?: { readonly point: Vector3; readonly distance: number }
  /** Millimeters one screen pixel covers at one millimeter from the eye. */
  readonly pixelSpread: number
}
