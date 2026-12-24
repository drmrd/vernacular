import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  createPorch,
  deriveSceneGraph,
  type CameraPose,
  type Floor,
  type Point,
  type Porch,
  type Project,
} from '../../core'
import { closedWalls, wallRun } from './harness-wall-runs'

// The invented two-story house of the `story-joint` scenes, which show the joint between a story
// and the one above it. The ground floor is a 6000 by 4000 mm room with a 3000 mm wing on its
// east side. The upper story stands 3000 mm up, over a 2438 mm ceiling, covers the main room only,
// and overhangs its front (the low-y side) by 1500 mm. Its two rooms share a wall that runs out to
// the front of the overhang. A porch stands on the front of the main room, wholly under the west
// upper room, with a low roof so that its ceiling and roof stay below the floor structure above.

const STORY_HEIGHT_MM = 3000
const MAIN_WIDTH_MM = 6000
const MAIN_DEPTH_MM = 4000
const WING_FAR_X_MM = 9000
const OVERHANG_MM = 1500
const PARTITION_X_MM = 3000
/** The house stands on its grade: the ground floor slab is this deep. */
const GRADE_BELOW_FLOOR_MM = 250

const PORCH_LEFT_MM = 200
const PORCH_WIDTH_MM = 2600
const PORCH_DEPTH_MM = 1200
const PORCH_DECK_DROP_MM = 100
const PORCH_PLATE_HEIGHT_MM = 2200
const PORCH_ROOF_PITCH = 0.05
const PORCH_ROOF_OVERHANG_MM = 100
const PORCH_COLUMN_WIDTH_MM = 150
const PORCH_COLUMN_SPACING_MM = 2400
const PORCH_PIER_WIDTH_MM = 200
const STEPS_WIDTH_MM = 1000
const TREAD_DEPTH_MM = 280

const MAIN_OUTLINE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: MAIN_WIDTH_MM, y: 0 },
  { x: MAIN_WIDTH_MM, y: MAIN_DEPTH_MM },
  { x: 0, y: MAIN_DEPTH_MM },
]

/** The wing's front, east, and back walls, from the main room and back to it. */
const WING_RUN: readonly Point[] = [
  { x: MAIN_WIDTH_MM, y: 0 },
  { x: WING_FAR_X_MM, y: 0 },
  { x: WING_FAR_X_MM, y: MAIN_DEPTH_MM },
  { x: MAIN_WIDTH_MM, y: MAIN_DEPTH_MM },
]

/** The upper story's outline, with a corner at each end of the wall between its rooms. */
const UPPER_OUTLINE: readonly Point[] = [
  { x: 0, y: -OVERHANG_MM },
  { x: PARTITION_X_MM, y: -OVERHANG_MM },
  { x: MAIN_WIDTH_MM, y: -OVERHANG_MM },
  { x: MAIN_WIDTH_MM, y: MAIN_DEPTH_MM },
  { x: PARTITION_X_MM, y: MAIN_DEPTH_MM },
  { x: 0, y: MAIN_DEPTH_MM },
]

const UPPER_PARTITION: readonly Point[] = [
  { x: PARTITION_X_MM, y: -OVERHANG_MM },
  { x: PARTITION_X_MM, y: MAIN_DEPTH_MM },
]

/** A porch on the front wall of the main room: columns, one flight, and a low roof. */
function porch(): Porch {
  const right = PORCH_LEFT_MM + PORCH_WIDTH_MM
  return createPorch({
    id: 'porch',
    edges: [
      { id: 'front', start: { x: PORCH_LEFT_MM, y: -PORCH_DEPTH_MM } },
      { id: 'east', start: { x: right, y: -PORCH_DEPTH_MM } },
      { id: 'wall', start: { x: right, y: 0 }, kind: 'attached' },
      { id: 'west', start: { x: PORCH_LEFT_MM, y: 0 } },
    ],
    deckDrop: PORCH_DECK_DROP_MM,
    plateHeight: PORCH_PLATE_HEIGHT_MM,
    supports: {
      shape: 'round',
      columnWidth: PORCH_COLUMN_WIDTH_MM,
      maximumSpacing: PORCH_COLUMN_SPACING_MM,
      pierHeight: 0,
      pierWidth: PORCH_PIER_WIDTH_MM,
    },
    steps: [
      {
        edgeId: 'front',
        position: PORCH_WIDTH_MM / 2,
        width: STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
      },
    ],
    roof: { pitch: PORCH_ROOF_PITCH, overhang: PORCH_ROOF_OVERHANG_MM },
  })
}

function groundFloor(): Floor {
  return {
    ...createFloor('Ground', {
      id: 'ground',
      walls: [...closedWalls(MAIN_OUTLINE, 'main'), ...wallRun(WING_RUN, 'wing')],
    }),
    porches: [porch()],
  }
}

function upperFloor(): Floor {
  return createFloor('Upper', {
    id: 'upper',
    elevation: STORY_HEIGHT_MM,
    walls: [...closedWalls(UPPER_OUTLINE, 'upper'), ...wallRun(UPPER_PARTITION, 'partition')],
  })
}

/** The whole invented house, with floors `ground` and `upper`. */
export function storyJointProject(): Project {
  return {
    ...createEmptyProject({
      name: 'Story joint harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [groundFloor(), upperFloor()],
    site: { gradeElevation: -GRADE_BELOW_FLOOR_MM },
  }
}

const STORY_JOINT_SCENE = deriveSceneGraph(storyJointProject(), BUILTIN_ELEMENT_KINDS)

/**
 * From a standing height in front of the house and to its west: the underside of the overhang, the
 * porch under it, and the joint along the front and west sides (world z is the negative of plan y).
 */
const OUTSIDE_CAMERA_POSE: CameraPose = {
  position: { x: -2600, y: 1000, z: 5800 },
  target: { x: 3200, y: 2400, z: -200 },
  near: 100,
  far: 40_000,
}

/**
 * Inside the main ground-floor room, 1600 mm up in its south-west corner, looking nearly level at
 * the far corner, so the ceiling is seen at a grazing angle right under the floor structure above.
 */
const INSIDE_CAMERA_POSE: CameraPose = {
  position: { x: 300, y: 1600, z: -300 },
  target: { x: 5700, y: 1550, z: -3700 },
  near: 100,
  far: 40_000,
}

/**
 * From a standing height off the front west corner of the upper story, close enough to read a
 * finish where a wall runs on into the floor structure under it, on the front and on the west side.
 */
const PAINTED_CAMERA_POSE: CameraPose = {
  position: { x: -2000, y: 2000, z: 4200 },
  target: { x: 600, y: 2900, z: 1400 },
  near: 100,
  far: 40_000,
}

/** The pose of each scene of the house. */
export const STORY_JOINT_CAMERA_POSES = [
  ['story-joint', OUTSIDE_CAMERA_POSE],
  ['story-joint-interior', INSIDE_CAMERA_POSE],
  ['story-joint-painted', PAINTED_CAMERA_POSE],
] as const

/** The story joint fixtures, spread into `HARNESS_FIXTURES`. */
export const STORY_JOINT_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'story-joint': STORY_JOINT_SCENE,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'story-joint-interior': STORY_JOINT_SCENE,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'story-joint-painted': STORY_JOINT_SCENE,
} as const
