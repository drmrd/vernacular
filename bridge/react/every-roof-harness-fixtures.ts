import {
  BUILTIN_ELEMENT_KINDS,
  createChimney,
  createEmptyProject,
  createFloor,
  createOpening,
  DEFAULT_CHIMNEY_DEPTH_MM,
  deriveSceneGraph,
  type CameraPose,
  type Chimney,
  type Floor,
  type Point,
  type Project,
} from '../../core'
import {
  BOW_WINDOW,
  CANTED_BAY,
  FRONT_WALL_ID,
  MAIN_GROUND_WALLS,
  MAIN_UPPER_WALLS,
  ORIEL,
} from './every-roof-building-bays'
import {
  FACE_INSET_MM,
  MAIN_FAR_X_MM,
  MAIN_FAR_Y_MM,
  NEAR_MM,
  WING_DEPTH_MM,
  WING_FAR_MM,
} from './every-roof-building-plan'
import { groundPorches } from './every-roof-building-porches'
import { groundRoofs, upperRoofs } from './every-roof-building-roofs'
import { wallRun } from './harness-wall-runs'

// The invented building of the `every-roof-building` scenes: one Victorian house that holds every
// roof, porch, chimney, and bay window case together. A 10000 by 7000 mm main block has a gambrel
// roof with box gutters and a cross gable on its front (the low-y side), and a one-story wing on
// its east side has a roof that runs under the main eave to the main wall. A walled courtyard
// behind the wing has no roof. The main block has a canted bay, a mansard porch, and a garden
// window on its front, a bow window and a wrap-around porch at its back, and an oriel on the west
// wall of its upper story. The wing has a porch whose roof joins the wing roof. One chimney stack
// stands in the main block against its east wall and one in the wing against its back wall.
//
// The project holds what the tools store, to the last stored digit: a test builds the same house with
// them from an empty project (`editor/shell/build-the-test-building.test.tsx`). Only the ids, the
// names, the order of the elements, and the corner an outline starts at are its own.
//
// Every outer wall has its center line 100 mm inside its outer face, so the east wall of the main
// block stands on the same center line on both stories (x = 9900).

const PERIOD = 'victorian'
const STORY_HEIGHT_MM = 3000
const GROUND_FLOOR_ID = 'ground'
const UPPER_FLOOR_ID = 'upper'
const COURT_DEPTH_MM = 9000
const GRADE_BELOW_FLOOR_MM = 600
const GARDEN_WINDOW_ALONG_FRONT_WALL_MM = 8500

const WING_FAR_X_MM = WING_FAR_MM - FACE_INSET_MM
const COURT_FAR_Y_MM = COURT_DEPTH_MM - FACE_INSET_MM

/** The wing front and far walls and the garden walls round the court, ending on the main wall. */
const WING_AND_COURT_RUN: readonly Point[] = [
  { x: MAIN_FAR_X_MM, y: NEAR_MM },
  { x: WING_FAR_X_MM, y: NEAR_MM },
  { x: WING_FAR_X_MM, y: COURT_FAR_Y_MM },
  { x: MAIN_FAR_X_MM, y: COURT_FAR_Y_MM },
  { x: MAIN_FAR_X_MM, y: MAIN_FAR_Y_MM },
]

/** The back wall of the wing, which also closes the court on its south side. */
const WING_BACK_RUN: readonly Point[] = [
  { x: WING_FAR_X_MM, y: WING_DEPTH_MM },
  { x: MAIN_FAR_X_MM, y: WING_DEPTH_MM },
]

function groundFloor(): Floor {
  return {
    ...createFloor('Ground', {
      id: GROUND_FLOOR_ID,
      walls: [
        ...MAIN_GROUND_WALLS,
        ...wallRun(WING_AND_COURT_RUN, 'wing'),
        ...wallRun(WING_BACK_RUN, 'wing-back'),
      ],
    }),
    openings: [
      createOpening({
        id: 'garden-window',
        type: 'garden-window',
        hostWallId: FRONT_WALL_ID,
        position: GARDEN_WINDOW_ALONG_FRONT_WALL_MM,
      }),
    ],
    bays: [CANTED_BAY, BOW_WINDOW],
    roofs: groundRoofs(PERIOD),
    porches: groundPorches(PERIOD),
  }
}

function upperFloor(): Floor {
  return {
    ...createFloor('Upper', {
      id: UPPER_FLOOR_ID,
      elevation: STORY_HEIGHT_MM,
      walls: [...MAIN_UPPER_WALLS],
    }),
    bays: [ORIEL],
    roofs: upperRoofs(PERIOD),
  }
}

const HALF_STACK_MM = DEFAULT_CHIMNEY_DEPTH_MM / 2
const MAIN_EAST_INNER_FACE_MM = MAIN_FAR_X_MM - FACE_INSET_MM
const WING_BACK_INNER_FACE_MM = WING_DEPTH_MM - FACE_INSET_MM

/** Two stacks, each flush against the inner face of a wall. */
function chimneys(): Chimney[] {
  return [
    createChimney({
      id: 'main-stack',
      baseFloorId: GROUND_FLOOR_ID,
      position: { x: MAIN_EAST_INNER_FACE_MM - HALF_STACK_MM, y: 3500 },
      rotation: Math.PI / 2,
    }),
    createChimney({
      id: 'wing-stack',
      baseFloorId: GROUND_FLOOR_ID,
      position: { x: 12_000, y: WING_BACK_INNER_FACE_MM - HALF_STACK_MM },
    }),
  ]
}

/**
 * The walled court behind the wing, tagged as open to the sky, with the wall faces round it and the
 * point inside it that the Purpose control stores.
 */
function courtRecord(): NonNullable<Project['roomRecords']>[number] {
  return {
    id: 'court',
    floorId: GROUND_FLOOR_ID,
    boundary: [
      { wallId: 'main-1', side: 'negative' },
      { wallId: 'wing-1', side: 'positive' },
      { wallId: 'wing-2', side: 'positive' },
      { wallId: 'wing-3', side: 'positive' },
      { wallId: 'wing-back-0', side: 'negative' },
    ],
    anchor: { x: 11_900, y: 7850 },
    purpose: 'courtyard',
  }
}

/** The whole invented building, with floors `ground` and `upper`. */
export function everyRoofProject(): Project {
  return {
    ...createEmptyProject({
      name: 'Every roof harness',
      units: 'metric',
      period: PERIOD,
      appVersion: 'harness',
    }),
    floors: [groundFloor(), upperFloor()],
    chimneys: chimneys(),
    roomRecords: [courtRecord()],
    site: { gradeElevation: -GRADE_BELOW_FLOOR_MM },
  }
}

const EVERY_ROOF_SCENE = deriveSceneGraph(everyRoofProject(), BUILTIN_ELEMENT_KINDS)

/**
 * From above the front, a little to the right: the canted bay clear of the mansard porch, the garden
 * window, the cross gable between the two stretches of the front gutter, the porch roof that joins
 * the wing roof, and both stacks (world z is the negative of plan y).
 */
const FRONT_CAMERA_POSE: CameraPose = {
  position: { x: 8820, y: 9940, z: 7900 },
  target: { x: 7200, y: 2650, z: -2000 },
  near: 100,
  far: 60_000,
}

/** From above the back left: the oriel, the wrap-around porch with its arm, and the bow window behind the arm. */
const REAR_CAMERA_POSE: CameraPose = {
  position: { x: -2450, y: 8130, z: -14_210 },
  target: { x: 4600, y: 2300, z: -5600 },
  near: 100,
  far: 60_000,
}

/** The pose of each scene of the building, which shows one side of it from close by. */
export const EVERY_ROOF_CAMERA_POSES = [
  ['every-roof-building', FRONT_CAMERA_POSE],
  ['every-roof-building-rear', REAR_CAMERA_POSE],
] as const

/** The every roof building fixtures, spread into `HARNESS_FIXTURES`. */
export const EVERY_ROOF_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'every-roof-building': EVERY_ROOF_SCENE,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'every-roof-building-rear': EVERY_ROOF_SCENE,
} as const
