import type { CameraPose } from '../../core'
import {
  ADJACENT_ROOMS_CAMERA_POSE,
  ADJACENT_ROOMS_FINISHES_CAMERA_POSE,
} from './adjacent-rooms-fixture'
import { BOX_GUTTER_CAMERA_POSE } from './box-gutter-harness-fixtures'
import { EVERY_ROOF_CAMERA_POSES } from './every-roof-harness-fixtures'
import type { HarnessScene } from './harness-fixtures'
import { MASONRY_OPENINGS_CAMERA_POSES } from './masonry-openings-harness-fixtures'
import { SHED_ROOF_PORCH_CAMERA_POSE } from './shed-roof-porch-harness-fixtures'
import { STORY_JOINT_CAMERA_POSES } from './story-joint-harness-fixtures'

// The geometries whose subject does not show in the standing auto-frame, each with its own pose.
const GEOMETRY_CAMERA_POSES = new Map<HarnessScene, CameraPose>([
  ['adjacent-rooms', ADJACENT_ROOMS_CAMERA_POSE],
  ['adjacent-rooms-finishes', ADJACENT_ROOMS_FINISHES_CAMERA_POSE],
  ['box-gutter-house', BOX_GUTTER_CAMERA_POSE],
  ...EVERY_ROOF_CAMERA_POSES,
  ...STORY_JOINT_CAMERA_POSES,
  ...MASONRY_OPENINGS_CAMERA_POSES,
  ['shed-roof-upper-porch', SHED_ROOF_PORCH_CAMERA_POSE],
])

/**
 * The single place the harness camera is chosen. Precedence: a named environment
 * state's own `cameraPose` (an interior view through a window) wins; failing that, a
 * per-geometry override (the adjacent-rooms view of the shared slab underside from
 * below the floor datum, ADR-0150, the view of the adjacent rooms from over their wall tops, for
 * two floor finishes, the view down into a box gutter, a view of one side of the every-roof
 * building, a view of the story joint from outside or inside, a view of the
 * front of the house with masonry openings, or the view up at a shed roof over an
 * upper porch); failing both, undefined, so the state auto-frames its own bounds. Every other
 * geometry frames its own bounds.
 */
export function resolveHarnessCameraPose(
  scene: HarnessScene,
  environment?: { cameraPose?: CameraPose },
): CameraPose | undefined {
  return environment?.cameraPose ?? GEOMETRY_CAMERA_POSES.get(scene)
}
