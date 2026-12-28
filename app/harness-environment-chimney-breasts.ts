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

// The chimney-courses-close state looks at the south-east corner of the chimney-roof scene's stack
// from just above the roof, so two faces and the cap show and a brick course is about 12 px high.
const CHIMNEY_COURSES_CLOSE_CAMERA_POSE: CameraPose = {
  position: { x: 3900, y: 4000, z: -100 },
  target: { x: 3305, y: 3900, z: -695 },
  near: 50,
  far: 40000,
}

/** The environment states of the chimney scenes, at the given site and observation instant. */
export function chimneyBreastEnvironmentStates(
  site: Site,
  observedAt: ObservationInstant,
): [string, HarnessEnvironmentState][] {
  const shared = { site, observedAt, realistic: true } as const
  return [
    [
      'chimney-breasts-interior',
      { ...shared, scene: 'chimney-breasts', cameraPose: CHIMNEY_BREASTS_INTERIOR_CAMERA_POSE },
    ],
    [
      'chimney-courses-close',
      { ...shared, scene: 'chimney-roof', cameraPose: CHIMNEY_COURSES_CLOSE_CAMERA_POSE },
    ],
  ]
}
