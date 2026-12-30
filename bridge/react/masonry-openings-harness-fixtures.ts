import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  createOpening,
  deriveSceneGraph,
  type CameraPose,
  type Floor,
  type NewOpeningOptions,
  type Opening,
  type Point,
  type Project,
} from '../../core'
import { closedWalls } from './harness-wall-runs'

// The invented two-story house of the `masonry-openings` scene: one room on each story, with its
// openings in the front (the low-y side), for the stones that follow the cladding of each story.

const STORY_HEIGHT_MM = 3000
const HOUSE_WIDTH_MM = 6000
const HOUSE_DEPTH_MM = 4000

const DOOR_CENTER_MM = 1800
const GROUND_WINDOW_CENTER_MM = 4200
// The first two upper windows are 900 wide and stand 60 apart.
const UPPER_WEST_WINDOW_CENTER_MM = 1300
const UPPER_MIDDLE_WINDOW_CENTER_MM = 2260
const ARCHED_WINDOW_CENTER_MM = 4600

const OUTLINE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: HOUSE_WIDTH_MM, y: 0 },
  { x: HOUSE_WIDTH_MM, y: HOUSE_DEPTH_MM },
  { x: 0, y: HOUSE_DEPTH_MM },
]

/** An opening in the front wall of a story, the first of its closed run. */
function frontOpening(floorId: string, placed: Omit<NewOpeningOptions, 'hostWallId'>): Opening {
  return createOpening({ ...placed, hostWallId: `${floorId}-0` })
}

function groundFloor(): Floor {
  return {
    ...createFloor('Ground', { id: 'ground', walls: closedWalls(OUTLINE, 'ground') }),
    openings: [
      frontOpening('ground', {
        id: 'front-door',
        type: 'single-swing-door',
        position: DOOR_CENTER_MM,
      }),
      frontOpening('ground', {
        id: 'front-window',
        type: 'double-hung-window',
        position: GROUND_WINDOW_CENTER_MM,
      }),
    ],
  }
}

function upperFloor(): Floor {
  return {
    ...createFloor('Upper', {
      id: 'upper',
      elevation: STORY_HEIGHT_MM,
      walls: closedWalls(OUTLINE, 'upper'),
    }),
    openings: [
      frontOpening('upper', {
        id: 'west-window',
        type: 'double-hung-window',
        position: UPPER_WEST_WINDOW_CENTER_MM,
      }),
      frontOpening('upper', {
        id: 'middle-window',
        type: 'double-hung-window',
        position: UPPER_MIDDLE_WINDOW_CENTER_MM,
      }),
      frontOpening('upper', {
        id: 'arched-window',
        type: 'arched-window',
        position: ARCHED_WINDOW_CENTER_MM,
      }),
    ],
  }
}

/** The whole invented house, with floors `ground` and `upper`. */
export function masonryOpeningsProject(): Project {
  return {
    ...createEmptyProject({
      name: 'Masonry openings harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [groundFloor(), upperFloor()],
  }
}

/**
 * From 2200 mm up in front of the west end of the house, so that both stories fit in the frame
 * (world z is the negative of plan y).
 */
const FRONT_CAMERA_POSE: CameraPose = {
  position: { x: 600, y: 2200, z: 8500 },
  target: { x: 3000, y: 2500, z: 0 },
  near: 100,
  far: 40_000,
}

/** The pose of the scene of the house. */
export const MASONRY_OPENINGS_CAMERA_POSES = [['masonry-openings', FRONT_CAMERA_POSE]] as const

/** The masonry openings fixture, spread into `HARNESS_FIXTURES`. */
export const MASONRY_OPENINGS_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'masonry-openings': deriveSceneGraph(masonryOpeningsProject(), BUILTIN_ELEMENT_KINDS),
} as const
