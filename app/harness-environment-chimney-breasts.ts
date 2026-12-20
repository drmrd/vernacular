import type { CameraPose, ObservationInstant, Site } from '../core'
import type { HarnessEnvironmentState } from './harness-environment'

// The chimney-breasts-interior state stands in the room's southwest corner, 1600 mm up, and looks
// northeast and slightly down, so the flush stack and the wall it touches show beside the center
// stack and not behind it (world z is the negative of plan y).
const CHIMNEY_BREASTS_INTERIOR_CAMERA_POSE: CameraPose = {
  position: { x: 700, y: 1600, z: -600 },
  target: { x: 2900, y: 1200, z: -3000 },
  near: 100,
  far: 40000,
}

/** The environment states of the chimney breast scene, at the given site and observation instant. */
export function chimneyBreastEnvironmentStates(
  site: Site,
  observedAt: ObservationInstant,
): [string, HarnessEnvironmentState][] {
  return [
    [
      'chimney-breasts-interior',
      {
        site,
        observedAt,
        realistic: true,
        scene: 'chimney-breasts',
        cameraPose: CHIMNEY_BREASTS_INTERIOR_CAMERA_POSE,
      },
    ],
  ]
}
