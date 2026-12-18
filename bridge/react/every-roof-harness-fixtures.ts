import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  createRoof,
  createWall,
  deriveSceneGraph,
  type Floor,
  type Point,
  type Project,
  type Roof,
  type RoofEdge,
  type Wall,
} from '../../core'
import { roofedSouthWallPorch } from './porch-harness-fixtures'

// The invented building of the `every-roof-building` scene: one Victorian house that holds every
// roof case of the roofs and porches spec together. A 10000 by 7000 mm main block under a hip
// roof has a cross gable on its front (the low-y side), a canted bay on its ground floor, and a
// one-story wing on its east side whose roof runs under the main eave to the main wall. A porch
// on the front of the wing has a roof that joins the wing roof, and a walled courtyard behind the
// wing has no roof. Walls are 200 mm thick. Every outer wall has its center line 100 mm inside its
// outer face, so the east wall of the main block stands on the same center line on both stories
// (x = 9900). The Roof tool snaps to that shared center line, so the wing roof's west corners are
// drawn with snapping off, at the outer face of the upper wall (x = 10000).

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
const COVERED_ROOF_LEFT_MM = 4000
const COVERED_ROOF_FRONT_MM = 4000
const COVERED_ROOF_RIGHT_MM = 6000
const COVERED_ROOF_BACK_MM = 6000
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
const GRADE_BELOW_FLOOR_MM = 600
const COURT_CENTER: Point = { x: (MAIN_WIDTH_MM + WING_FAR_MM) / 2, y: 7000 }

const NEAR_CENTER_LINE_MM = FACE_INSET_MM
const MAIN_FAR_X = MAIN_WIDTH_MM - FACE_INSET_MM
const MAIN_FAR_Y = MAIN_DEPTH_MM - FACE_INSET_MM
const WING_FAR_X = WING_FAR_MM - FACE_INSET_MM
const COURT_FAR_Y = COURT_DEPTH_MM - FACE_INSET_MM
const BAY_FRONT_CENTER_Y = BAY_FRONT_MM + FACE_INSET_MM

/** The upper story center line outline, counterclockwise. */
const UPPER_OUTLINE: readonly Point[] = [
  { x: NEAR_CENTER_LINE_MM, y: NEAR_CENTER_LINE_MM },
  { x: MAIN_FAR_X, y: NEAR_CENTER_LINE_MM },
  { x: MAIN_FAR_X, y: MAIN_FAR_Y },
  { x: NEAR_CENTER_LINE_MM, y: MAIN_FAR_Y },
]

/** The ground main block center line outline with the bay on its front, counterclockwise. */
const GROUND_MAIN_OUTLINE: readonly Point[] = [
  { x: NEAR_CENTER_LINE_MM, y: NEAR_CENTER_LINE_MM },
  { x: BAY_BACK_LEFT_MM + BAY_CORNER_SHIFT_MM, y: NEAR_CENTER_LINE_MM },
  { x: BAY_FRONT_LEFT_MM + BAY_CORNER_SHIFT_MM, y: BAY_FRONT_CENTER_Y },
  { x: BAY_FRONT_RIGHT_MM - BAY_CORNER_SHIFT_MM, y: BAY_FRONT_CENTER_Y },
  { x: BAY_BACK_RIGHT_MM - BAY_CORNER_SHIFT_MM, y: NEAR_CENTER_LINE_MM },
  { x: MAIN_FAR_X, y: NEAR_CENTER_LINE_MM },
  { x: MAIN_FAR_X, y: MAIN_FAR_Y },
  { x: NEAR_CENTER_LINE_MM, y: MAIN_FAR_Y },
]

/** The wing front and far walls and the garden walls round the court, ending on the main wall. */
const WING_AND_COURT_RUN: readonly Point[] = [
  { x: MAIN_FAR_X, y: NEAR_CENTER_LINE_MM },
  { x: WING_FAR_X, y: NEAR_CENTER_LINE_MM },
  { x: WING_FAR_X, y: COURT_FAR_Y },
  { x: MAIN_FAR_X, y: COURT_FAR_Y },
  { x: MAIN_FAR_X, y: MAIN_FAR_Y },
]

/** The back wall of the wing, which also closes the court on its south side. */
const WING_BACK_RUN: readonly Point[] = [
  { x: WING_FAR_X, y: WING_DEPTH_MM },
  { x: MAIN_FAR_X, y: WING_DEPTH_MM },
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

type RoofCorner = Pick<RoofEdge, 'start' | 'kind'>
type RoofEdgeKinds = readonly [
  RoofEdge['kind'],
  RoofEdge['kind'],
  RoofEdge['kind'],
  RoofEdge['kind'],
]

function roofOn(corners: readonly RoofCorner[], values: RoofValues) {
  return createRoof({
    ...values,
    edges: corners.map(({ start, kind }, index) => ({ id: `${values.id}-${index}`, start, kind })),
  })
}

function periodRoof(id: string, corners: readonly RoofCorner[]): Roof {
  return roofOn(corners, { id, pitch: PERIOD_PITCH, overhang: PERIOD_OVERHANG_MM })
}

interface Rectangle {
  readonly left: number
  readonly front: number
  readonly right: number
  readonly back: number
}

/** The corners of a rectangle, counterclockwise from its front left, each with the kind of the edge that starts there. */
function rectangleCorners(
  { left, front, right, back }: Rectangle,
  kinds: RoofEdgeKinds,
): RoofCorner[] {
  const [frontKind, rightKind, backKind, leftKind] = kinds
  return [
    { start: { x: left, y: front }, kind: frontKind },
    { start: { x: right, y: front }, kind: rightKind },
    { start: { x: right, y: back }, kind: backKind },
    { start: { x: left, y: back }, kind: leftKind },
  ]
}

/** A roof nobody sees: it pins a roof that another roof, the main hip, covers entirely. */
function coveredRoof(): Roof {
  return periodRoof(
    'covered-roof',
    rectangleCorners(
      {
        left: COVERED_ROOF_LEFT_MM,
        front: COVERED_ROOF_FRONT_MM,
        right: COVERED_ROOF_RIGHT_MM,
        back: COVERED_ROOF_BACK_MM,
      },
      ['eave', 'eave', 'eave', 'eave'],
    ),
  )
}

function upperRoofs(): Roof[] {
  const mainCorners = rectangleCorners(
    { left: 0, front: 0, right: MAIN_WIDTH_MM, back: MAIN_DEPTH_MM },
    ['eave', 'eave', 'eave', 'eave'],
  )
  const gableCorners = rectangleCorners(
    {
      left: CROSS_GABLE_LEFT_MM,
      front: CROSS_GABLE_FRONT_MM,
      right: CROSS_GABLE_RIGHT_MM,
      back: CROSS_GABLE_BACK_MM,
    },
    ['gable', 'eave', 'gable', 'eave'],
  )
  return [
    periodRoof('main-hip', mainCorners),
    periodRoof('cross-gable', gableCorners),
    coveredRoof(),
  ]
}

function groundRoofs(): Roof[] {
  const wingCorners = rectangleCorners(
    { left: MAIN_WIDTH_MM, front: 0, right: WING_FAR_MM, back: WING_DEPTH_MM },
    ['eave', 'eave', 'eave', 'abutting'],
  )
  const bayCorners: RoofCorner[] = [
    { start: { x: BAY_BACK_LEFT_MM, y: 0 }, kind: 'eave' },
    { start: { x: BAY_FRONT_LEFT_MM, y: BAY_FRONT_MM }, kind: 'eave' },
    { start: { x: BAY_FRONT_RIGHT_MM, y: BAY_FRONT_MM }, kind: 'eave' },
    { start: { x: BAY_BACK_RIGHT_MM, y: 0 }, kind: 'abutting' },
  ]
  return [
    periodRoof('wing-roof', wingCorners),
    roofOn(bayCorners, { id: 'bay-roof', pitch: BAY_PITCH, overhang: BAY_OVERHANG_MM }),
  ]
}

/** The porch on the wing front, whose roof stands above the wing eave and runs into the wing roof. */
function wingPorch() {
  return roofedSouthWallPorch(PORCH_LEFT_MM, PORCH_WIDTH_MM, PORCH_DEPTH_MM)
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
