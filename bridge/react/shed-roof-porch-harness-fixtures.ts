import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  createPorch,
  createRoof,
  deriveSceneGraph,
  type CameraPose,
  type Floor,
  type NewPorchSteps,
  type Point,
  type Porch,
  type Project,
  type Roof,
  type RoofEdgeKind,
} from '../../core'
import { closedWalls, HARNESS_WALL_THICKNESS_MM, wallRun } from './harness-wall-runs'

// The invented two-story house of the `shed-roof-upper-porch` scene. A 6000 by 4000 mm main block
// has a shed roof whose high side is the front (the low-y side) and runs far out over it, so a
// viewer in front of the house sees the underside. A one-story wing on its east side has a shed
// roof that falls to the front, and the back wall of the wing runs at a slant, so the high gable of
// that roof is not square to its eave. A porch stands on the front of the main block on each story,
// the upper one with its piers on its deck and nothing below them.

const STORY_HEIGHT_MM = 3000
const WALL_HEIGHT_MM = 2700
const GRADE_BELOW_FLOOR_MM = 600
const MAIN_WIDTH_MM = 6000
const MAIN_DEPTH_MM = 4000
const WING_FAR_X_MM = 11_000
/** The wing is less deep at its far end than at the main block, which slants its back wall. */
const WING_DEPTH_MM = 3700
const WING_FAR_DEPTH_MM = 2400
const HALF_WALL_MM = HARNESS_WALL_THICKNESS_MM / 2

const PITCH = 0.5
const EAVE_OVERHANG_MM = 400
const MAIN_RAKE_OVERHANG_MM = 1200
const WING_RAKE_OVERHANG_MM = 300

const PORCH_LEFT_MM = 600
const PORCH_RIGHT_MM = 5000
const PORCH_DEPTH_MM = 1800
const DECK_DROP_MM = 150
const STEPS_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280

/**
 * The finish of the scene (`&paint=roof-finishes`) goes to the roof with this id, which leaves the
 * roof of the wing as it is without one.
 */
const FINISHED_ROOF_ID = 'roof'

const MAIN_FACES: readonly Point[] = [
  { x: 0, y: 0 },
  { x: MAIN_WIDTH_MM, y: 0 },
  { x: MAIN_WIDTH_MM, y: MAIN_DEPTH_MM },
  { x: 0, y: MAIN_DEPTH_MM },
]

/** The center lines of the main block's walls, half a wall inside its faces. */
const MAIN_WALL_CENTERS: readonly Point[] = [
  { x: HALF_WALL_MM, y: HALF_WALL_MM },
  { x: MAIN_WIDTH_MM - HALF_WALL_MM, y: HALF_WALL_MM },
  { x: MAIN_WIDTH_MM - HALF_WALL_MM, y: MAIN_DEPTH_MM - HALF_WALL_MM },
  { x: HALF_WALL_MM, y: MAIN_DEPTH_MM - HALF_WALL_MM },
]

/** How far the back face of the wing runs back for each millimeter along the wing. */
const WING_BACK_SLANT = (WING_FAR_DEPTH_MM - WING_DEPTH_MM) / (WING_FAR_X_MM - MAIN_WIDTH_MM)

/** A point on the center line of the wing's slanted back wall, half a wall inside its back face. */
function wingBackCenterAt(x: number): Point {
  const faceY = WING_DEPTH_MM + WING_BACK_SLANT * (x - MAIN_WIDTH_MM)
  return { x, y: faceY - HALF_WALL_MM * Math.hypot(1, WING_BACK_SLANT) }
}

/** The front, far, and slanted back walls of the wing, from the main block and back to it. */
const WING_WALL_CENTERS: readonly Point[] = [
  { x: MAIN_WIDTH_MM - HALF_WALL_MM, y: HALF_WALL_MM },
  { x: WING_FAR_X_MM - HALF_WALL_MM, y: HALF_WALL_MM },
  wingBackCenterAt(WING_FAR_X_MM - HALF_WALL_MM),
  wingBackCenterAt(MAIN_WIDTH_MM - HALF_WALL_MM),
]

function edgesOf(corners: readonly Point[], sides: readonly (readonly [string, RoofEdgeKind])[]) {
  return sides.map(([id, kind], index) => ({ id, kind, start: corners[index] as Point }))
}

/** A shed roof that is low at the back, so its front is a high gable under a deep overhang. */
function mainRoof(): Roof {
  return createRoof({
    id: FINISHED_ROOF_ID,
    edges: edgesOf(MAIN_FACES, [
      ['front', 'gable'],
      ['east', 'gable'],
      ['back', 'eave'],
      ['west', 'gable'],
    ]),
    pitch: PITCH,
    overhang: EAVE_OVERHANG_MM,
    rakeOverhang: MAIN_RAKE_OVERHANG_MM,
  })
}

/** A shed roof that is low at the front, whose high gable follows the slanted back wall. */
function wingRoof(): Roof {
  const corners: readonly Point[] = [
    { x: MAIN_WIDTH_MM, y: 0 },
    { x: WING_FAR_X_MM, y: 0 },
    { x: WING_FAR_X_MM, y: WING_FAR_DEPTH_MM },
    { x: MAIN_WIDTH_MM, y: WING_DEPTH_MM },
  ]
  return createRoof({
    id: 'wing-roof',
    edges: edgesOf(corners, [
      ['wing-front', 'eave'],
      ['wing-far', 'gable'],
      ['wing-back', 'gable'],
      ['wing-wall', 'abutting'],
    ]),
    pitch: PITCH,
    overhang: EAVE_OVERHANG_MM,
    rakeOverhang: WING_RAKE_OVERHANG_MM,
  })
}

/** A porch with no roof on the front of the main block: columns on piers, and a railing. */
function frontPorch(id: string, steps: readonly NewPorchSteps[]): Porch {
  return createPorch({
    id,
    edges: [
      { id: 'front', start: { x: PORCH_LEFT_MM, y: -PORCH_DEPTH_MM } },
      { id: 'east', start: { x: PORCH_RIGHT_MM, y: -PORCH_DEPTH_MM } },
      { id: 'wall', start: { x: PORCH_RIGHT_MM, y: 0 }, kind: 'attached' },
      { id: 'west', start: { x: PORCH_LEFT_MM, y: 0 } },
    ],
    deckDrop: DECK_DROP_MM,
    supports: {
      shape: 'round',
      columnWidth: 150,
      maximumSpacing: 2400,
      pierHeight: 750,
      pierWidth: 400,
    },
    railing: { height: 750 },
    steps: [...steps],
  })
}

const FRONT_STEPS: NewPorchSteps = {
  edgeId: 'front',
  position: (PORCH_RIGHT_MM - PORCH_LEFT_MM) / 2,
  width: STEPS_WIDTH_MM,
  treadDepth: TREAD_DEPTH_MM,
}

function groundFloor(): Floor {
  return {
    ...createFloor('Ground', {
      id: 'ground',
      defaultCeilingHeight: WALL_HEIGHT_MM,
      walls: [...closedWalls(MAIN_WALL_CENTERS, 'main'), ...wallRun(WING_WALL_CENTERS, 'wing')],
    }),
    roofs: [wingRoof()],
    porches: [frontPorch('ground-porch', [FRONT_STEPS])],
  }
}

function upperFloor(): Floor {
  return {
    ...createFloor('Upper', {
      id: 'upper',
      elevation: STORY_HEIGHT_MM,
      defaultCeilingHeight: WALL_HEIGHT_MM,
      walls: closedWalls(MAIN_WALL_CENTERS, 'upper'),
    }),
    roofs: [mainRoof()],
    porches: [frontPorch('upper-porch', [])],
  }
}

/** The whole invented house, with floors `ground` and `upper`. */
export function shedRoofPorchProject(): Project {
  return {
    ...createEmptyProject({
      name: 'Shed roof and upper porch harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [groundFloor(), upperFloor()],
    site: { gradeElevation: -GRADE_BELOW_FLOOR_MM },
  }
}

/**
 * From in front of the wing, higher than its roof and lower than the front of the main roof: the
 * underside of the main roof, the slanted high gable of the wing roof from above, and both porches
 * from the side (world z is the negative of plan y).
 */
export const SHED_ROOF_PORCH_CAMERA_POSE: CameraPose = {
  position: { x: 10_500, y: 5600, z: 7200 },
  target: { x: 5600, y: 4000, z: -800 },
  near: 100,
  far: 40_000,
}

/** The shed roof and upper porch fixture, spread into `HARNESS_FIXTURES`. */
export const SHED_ROOF_PORCH_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'shed-roof-upper-porch': deriveSceneGraph(shedRoofPorchProject(), BUILTIN_ELEMENT_KINDS),
} as const
