import type { CameraPose, ObservationInstant, Site } from '../core'
import type { HarnessEnvironmentState } from './harness-environment'

// The image-textures state stands in the middle of its 6000 by 4000 mm room, 1500 mm up, and
// looks south-west and slightly down at a point 900 mm up near the south-west corner, so the
// frame holds the floor, the ceiling, the west and south walls, the return wall, and the door.
const IMAGE_TEXTURES_INTERIOR_CAMERA_POSE: CameraPose = {
  position: { x: 3700, y: 1500, z: -2700 },
  target: { x: 500, y: 900, z: -500 },
  near: 100,
  far: 40000,
}

// The image-textures-exterior-close state stands 1800 mm south of the south wall's centerline,
// 1200 mm up, and looks straight north at the wall's exterior face between the door and the
// south-east corner, so the face fills the frame width and one 300 mm brick course of a 600 mm
// tile spans about 27 of the frame's 240 px (75 degree vertical field of view).
const IMAGE_TEXTURES_EXTERIOR_CLOSE_CAMERA_POSE: CameraPose = {
  position: { x: 4000, y: 1200, z: 1800 },
  target: { x: 4000, y: 1200, z: 0 },
  near: 100,
  far: 40000,
}

// The floor-pattern-close state looks almost straight down from 150 mm above the middle of the
// room, so the joints of a fine floor pattern stay visible. A floor texture starts at the plan
// origin, so every second course of the strip floor has an end joint at x 3600. The frame shows
// about 310 by 240 mm of floor, clear of the walls.
const FLOOR_PATTERN_CLOSE_CAMERA_POSE: CameraPose = {
  position: { x: 3600, y: 150, z: -2000 },
  target: { x: 3600, y: 0, z: -2024 },
  near: 50,
  far: 40000,
}

// The cladding-close state looks square at the south wall's outer face (plan y -57) from 500 mm
// away, so a brick course is about 21 of the frame's 240 px.
const CLADDING_CLOSE_CAMERA_POSE: CameraPose = {
  position: { x: 4000, y: 1200, z: 557 },
  target: { x: 4000, y: 1200, z: 0 },
  near: 50,
  far: 40000,
}

// The cladding-corner state looks at the south-east corner from outside, so both faces show.
const CLADDING_CORNER_CAMERA_POSE: CameraPose = {
  position: { x: 6600, y: 1250, z: 600 },
  target: { x: 6057, y: 1200, z: 57 },
  near: 50,
  far: 40000,
}

/** The environment states of the image textures scene, at the given site and observation instant. */
export function imageTexturesEnvironmentStates(
  site: Site,
  observedAt: ObservationInstant,
): [string, HarnessEnvironmentState][] {
  const shared = { site, observedAt, realistic: true, scene: 'image-textures' } as const
  return [
    ['image-textures-interior', { ...shared, cameraPose: IMAGE_TEXTURES_INTERIOR_CAMERA_POSE }],
    [
      'image-textures-exterior-close',
      { ...shared, cameraPose: IMAGE_TEXTURES_EXTERIOR_CLOSE_CAMERA_POSE },
    ],
    ['floor-pattern-close', { ...shared, cameraPose: FLOOR_PATTERN_CLOSE_CAMERA_POSE }],
    ['cladding-close', { ...shared, cameraPose: CLADDING_CLOSE_CAMERA_POSE }],
    ['cladding-corner', { ...shared, cameraPose: CLADDING_CORNER_CAMERA_POSE }],
  ]
}
