import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  createPorch,
  createRoof,
  createWall,
  deriveSceneGraph,
  type Floor,
  type Point,
  type Project,
  type Roof,
  type RoofEdgeKind,
  type Wall,
} from '../../core'
import { southWallEdges } from './porch-harness-fixtures'

// The invented building of the `every-roof-building` scene: one Victorian house that holds every
// roof case of the roofs and porches spec together. A 10000 by 7000 mm main block under a hip
// roof has a cross gable on its front (the low-y side), a canted bay on its ground floor, and a
// one-story wing on its east side whose roof runs under the main eave to the main wall. A porch
// on the front of the wing has a roof that joins the wing roof, and a walled courtyard behind the
// wing has no roof. Walls are 200 mm thick. A wall of one room has its center line 100 mm inside
// its outer face; a wall that two rooms share has its center line on the round number, because
// that line is the outer edge of both rooms and the corner the Roof tool snaps to.

const WALL_THICKNESS_MM = 200
const FACE_INSET_MM = WALL_THICKNESS_MM / 2
const STORY_HEIGHT_MM = 3000
const CEILING_HEIGHT_MM = 2700
const GROUND_FLOOR_ID = 'ground'
const UPPER_FLOOR_ID = 'upper'
const PERIOD_PITCH = 0.75
const PERIOD_OVERHANG_MM = 400
const MAIN_WIDTH_MM = 10000
const MAIN_DEPTH_MM = 7000
const CROSS_GABLE_LEFT_MM = 3000
const CROSS_GABLE_RIGHT_MM = 7000
const CROSS_GABLE_FRONT_MM = -1000
const CROSS_GABLE_BACK_MM = 3500
const BAY_BACK_LEFT_MM = 400
const BAY_FRONT_LEFT_MM = 1000
const BAY_FRONT_RIGHT_MM = 2200
const BAY_BACK_RIGHT_MM = 2800
const BAY_FRONT_MM = -600
const BAY_PITCH = 0.5
const BAY_OVERHANG_MM = 300
/** How far a bay corner on a center line moves along the wall from its outer corner: the 45 degree turn. */
const BAY_CORNER_SHIFT_MM = FACE_INSET_MM * (Math.SQRT2 - 1)
const WING_FAR_MM = 14000
const WING_DEPTH_MM = 5000
const COURT_DEPTH_MM = 9000
const PORCH_LEFT_MM = 10500
const PORCH_WIDTH_MM = 3000
const PORCH_DEPTH_MM = 2000
const PORCH_PITCH = 0.25
const PORCH_OVERHANG_MM = 300
const DECK_DROP_MM = 150
const COLUMN_WIDTH_MM = 150
const MAXIMUM_COLUMN_SPACING_MM = 2400
const PIER_HEIGHT_MM = 750
const PIER_WIDTH_MM = 400
const STEPS_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280
const GRADE_BELOW_FLOOR_MM = 600
const COURT_CENTER: Point = { x: (MAIN_WIDTH_MM + WING_FAR_MM) / 2, y: 7000 }

const NEAR = FACE_INSET_MM
const MAIN_FAR_X = MAIN_WIDTH_MM - FACE_INSET_MM
const MAIN_FAR_Y = MAIN_DEPTH_MM - FACE_INSET_MM
const WING_FAR_X = WING_FAR_MM - FACE_INSET_MM
const COURT_FAR_Y = COURT_DEPTH_MM - FACE_INSET_MM
const BAY_FRONT_CENTER_Y = BAY_FRONT_MM + FACE_INSET_MM

/** The upper story center line outline, counterclockwise. */
const UPPER_OUTLINE: readonly Point[] = [
  { x: NEAR, y: NEAR },
  { x: MAIN_FAR_X, y: NEAR },
  { x: MAIN_FAR_X, y: MAIN_FAR_Y },
  { x: NEAR, y: MAIN_FAR_Y },
]

/** The ground main block center line outline with the bay on its front, counterclockwise. */
const GROUND_MAIN_OUTLINE: readonly Point[] = [
  { x: NEAR, y: NEAR },
  { x: BAY_BACK_LEFT_MM + BAY_CORNER_SHIFT_MM, y: NEAR },
  { x: BAY_FRONT_LEFT_MM + BAY_CORNER_SHIFT_MM, y: BAY_FRONT_CENTER_Y },
  { x: BAY_FRONT_RIGHT_MM - BAY_CORNER_SHIFT_MM, y: BAY_FRONT_CENTER_Y },
  { x: BAY_BACK_RIGHT_MM - BAY_CORNER_SHIFT_MM, y: NEAR },
  { x: MAIN_WIDTH_MM, y: NEAR },
  { x: MAIN_WIDTH_MM, y: MAIN_FAR_Y },
  { x: NEAR, y: MAIN_FAR_Y },
]

/** The wing front and far walls and the garden walls round the court, ending on the main wall. */
const WING_AND_COURT_RUN: readonly Point[] = [
  { x: MAIN_WIDTH_MM, y: NEAR },
  { x: WING_FAR_X, y: NEAR },
  { x: WING_FAR_X, y: COURT_FAR_Y },
  { x: MAIN_WIDTH_MM, y: COURT_FAR_Y },
  { x: MAIN_WIDTH_MM, y: MAIN_FAR_Y },
]

/** The back wall of the wing, which also closes the court on its south side. */
const WING_BACK_RUN: readonly Point[] = [
  { x: WING_FAR_X, y: WING_DEPTH_MM },
  { x: MAIN_WIDTH_MM, y: WING_DEPTH_MM },
]

function wallRun(corners: readonly Point[], prefix: string): Wall[] {
  return corners.slice(0, -1).map((start, index) =>
    createWall(start, corners[index + 1] as Point, {
      id: `${prefix}-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

function closedWalls(outline: readonly Point[], prefix: string): Wall[] {
  return wallRun([...outline, outline[0] as Point], prefix)
}

interface RoofValues {
  readonly id: string
  readonly pitch: number
  readonly overhang: number
}

function roofOn(corners: readonly Point[], kinds: readonly RoofEdgeKind[], values: RoofValues) {
  return createRoof({
    ...values,
    edges: corners.map((start, index) => ({
      id: `${values.id}-${index}`,
      start,
      kind: kinds[index] as RoofEdgeKind,
    })),
  })
}

function periodRoof(id: string, corners: readonly Point[], kinds: readonly RoofEdgeKind[]): Roof {
  return roofOn(corners, kinds, { id, pitch: PERIOD_PITCH, overhang: PERIOD_OVERHANG_MM })
}

interface Rectangle {
  readonly left: number
  readonly front: number
  readonly right: number
  readonly back: number
}

function rectangleCorners({ left, front, right, back }: Rectangle): Point[] {
  return [
    { x: left, y: front },
    { x: right, y: front },
    { x: right, y: back },
    { x: left, y: back },
  ]
}

function upperRoofs(): Roof[] {
  const mainCorners = rectangleCorners({
    left: 0,
    front: 0,
    right: MAIN_WIDTH_MM,
    back: MAIN_DEPTH_MM,
  })
  const gableCorners = rectangleCorners({
    left: CROSS_GABLE_LEFT_MM,
    front: CROSS_GABLE_FRONT_MM,
    right: CROSS_GABLE_RIGHT_MM,
    back: CROSS_GABLE_BACK_MM,
  })
  return [
    periodRoof('main-hip', mainCorners, ['eave', 'eave', 'eave', 'eave']),
    periodRoof('cross-gable', gableCorners, ['gable', 'eave', 'gable', 'eave']),
  ]
}

function groundRoofs(): Roof[] {
  const wingCorners = rectangleCorners({
    left: MAIN_WIDTH_MM,
    front: 0,
    right: WING_FAR_MM,
    back: WING_DEPTH_MM,
  })
  const bayCorners: Point[] = [
    { x: BAY_BACK_LEFT_MM, y: 0 },
    { x: BAY_FRONT_LEFT_MM, y: BAY_FRONT_MM },
    { x: BAY_FRONT_RIGHT_MM, y: BAY_FRONT_MM },
    { x: BAY_BACK_RIGHT_MM, y: 0 },
  ]
  return [
    periodRoof('wing-roof', wingCorners, ['eave', 'eave', 'eave', 'abutting']),
    roofOn(bayCorners, ['eave', 'eave', 'eave', 'abutting'], {
      id: 'bay-roof',
      pitch: BAY_PITCH,
      overhang: BAY_OVERHANG_MM,
    }),
  ]
}

/** The porch on the wing front, whose roof stands above the wing eave and runs into the wing roof. */
function wingPorch() {
  return createPorch({
    id: 'porch',
    edges: southWallEdges(PORCH_LEFT_MM, PORCH_WIDTH_MM, PORCH_DEPTH_MM),
    deckDrop: DECK_DROP_MM,
    supports: {
      shape: 'round',
      columnWidth: COLUMN_WIDTH_MM,
      maximumSpacing: MAXIMUM_COLUMN_SPACING_MM,
      pierHeight: PIER_HEIGHT_MM,
      pierWidth: PIER_WIDTH_MM,
    },
    steps: [
      {
        edgeId: 'south',
        position: PORCH_WIDTH_MM / 2,
        width: STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
      },
    ],
    roof: { pitch: PORCH_PITCH, overhang: PORCH_OVERHANG_MM },
  })
}

function groundFloor(): Floor {
  return {
    ...createFloor('Ground', {
      id: GROUND_FLOOR_ID,
      defaultCeilingHeight: CEILING_HEIGHT_MM,
      walls: [
        ...closedWalls(GROUND_MAIN_OUTLINE, 'main'),
        ...wallRun(WING_AND_COURT_RUN, 'wing'),
        ...wallRun(WING_BACK_RUN, 'wing-back'),
      ],
    }),
    roofs: groundRoofs(),
    porches: [wingPorch()],
  }
}

function upperFloor(): Floor {
  return {
    ...createFloor('Upper', {
      id: UPPER_FLOOR_ID,
      elevation: STORY_HEIGHT_MM,
      defaultCeilingHeight: CEILING_HEIGHT_MM,
      walls: closedWalls(UPPER_OUTLINE, 'upper'),
    }),
    roofs: upperRoofs(),
  }
}

/** The walled court behind the wing, tagged as open to the sky. */
function courtRecord(): NonNullable<Project['roomRecords']>[number] {
  return {
    id: 'court',
    floorId: GROUND_FLOOR_ID,
    boundary: [],
    anchor: COURT_CENTER,
    purpose: 'courtyard',
  }
}

/** The whole invented building, with floors `ground` and `upper`. */
export function everyRoofProject(): Project {
  return {
    ...createEmptyProject({
      name: 'Every roof harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [groundFloor(), upperFloor()],
    roomRecords: [courtRecord()],
    site: { gradeElevation: -GRADE_BELOW_FLOOR_MM },
  }
}

/** The every roof building fixture, spread into `HARNESS_FIXTURES`. */
export const EVERY_ROOF_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'every-roof-building': deriveSceneGraph(everyRoofProject(), BUILTIN_ELEMENT_KINDS),
} as const
