import {
  createEmptyProject,
  createFloor,
  createRoof,
  DEFAULT_WALL_THICKNESS_MM,
  deriveSceneGraph,
  type CameraPose,
  type NewRoofEdge,
  type Point,
  type Project,
  type Roof,
  type RoofGutter,
} from '../../core'
import { loopWalls } from './roof-harness-fixtures'

// The invented two-story house of the `box-gutter-house` scene: a 10000 by 8000 mm main block whose
// upper floor (elevation 3000, plate 2700 above it) has a hip roof, and a one-story wing, 4000 by
// 3500 mm, centered on its south side (the low-y side) under a gable roof that meets the main wall.
// The main roof has a copper gutter on its south and east eaves only, so one trough turns a corner
// and stops at the hips beside the plain eaves. The wing has an EPDM gutter on both eaves, which
// stops at the rakes and at the main wall. The roof outlines are the plate lines, which lie on the
// outer wall faces, so the walls run on center lines half a wall thickness inside them.

const STORY_HEIGHT_MM = 3000
const WALL_HEIGHT_MM = 2700
const BLOCK_WIDTH_MM = 10000
const BLOCK_DEPTH_MM = 8000
const WING_LEFT_MM = 3000
const WING_RIGHT_MM = 7000
const WING_FRONT_MM = -3500
const ROOF_PITCH = 0.5
const MAIN_OVERHANG_MM = 500
const WING_OVERHANG_MM = 300
const WING_RAKE_OVERHANG_MM = 200
const HALF_WALL_MM = DEFAULT_WALL_THICKNESS_MM / 2

const COPPER_GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'copper' }
const EPDM_GUTTER: RoofGutter = { kind: 'box', width: 150, depth: 100, liner: 'epdm' }

/** The block outline, counterclockwise. */
const MAIN_ROOF_EDGES: readonly NewRoofEdge[] = [
  { id: 'main-south', start: { x: 0, y: 0 }, gutter: COPPER_GUTTER },
  { id: 'main-east', start: { x: BLOCK_WIDTH_MM, y: 0 }, gutter: COPPER_GUTTER },
  { id: 'main-north', start: { x: BLOCK_WIDTH_MM, y: BLOCK_DEPTH_MM } },
  { id: 'main-west', start: { x: 0, y: BLOCK_DEPTH_MM } },
]

const WING_ROOF_EDGES: readonly NewRoofEdge[] = [
  { id: 'wing-front', start: { x: WING_LEFT_MM, y: WING_FRONT_MM }, kind: 'gable' },
  {
    id: 'wing-right',
    start: { x: WING_RIGHT_MM, y: WING_FRONT_MM },
    kind: 'eave',
    gutter: EPDM_GUTTER,
  },
  { id: 'wing-wall', start: { x: WING_RIGHT_MM, y: 0 }, kind: 'abutting' },
  { id: 'wing-left', start: { x: WING_LEFT_MM, y: 0 }, kind: 'eave', gutter: EPDM_GUTTER },
]

/** The center lines of the upper walls: the block outline moved in by half a wall thickness. */
const BLOCK_WALL_CENTERS: readonly Point[] = [
  { x: HALF_WALL_MM, y: HALF_WALL_MM },
  { x: BLOCK_WIDTH_MM - HALF_WALL_MM, y: HALF_WALL_MM },
  { x: BLOCK_WIDTH_MM - HALF_WALL_MM, y: BLOCK_DEPTH_MM - HALF_WALL_MM },
  { x: HALF_WALL_MM, y: BLOCK_DEPTH_MM - HALF_WALL_MM },
]

/** The same for the ground walls, which run out around the wing on the south side. */
const GROUND_WALL_CENTERS: readonly Point[] = [
  { x: HALF_WALL_MM, y: HALF_WALL_MM },
  { x: WING_LEFT_MM + HALF_WALL_MM, y: HALF_WALL_MM },
  { x: WING_LEFT_MM + HALF_WALL_MM, y: WING_FRONT_MM + HALF_WALL_MM },
  { x: WING_RIGHT_MM - HALF_WALL_MM, y: WING_FRONT_MM + HALF_WALL_MM },
  { x: WING_RIGHT_MM - HALF_WALL_MM, y: HALF_WALL_MM },
  ...BLOCK_WALL_CENTERS.slice(1),
]

function mainRoof(): Roof {
  return createRoof({
    id: 'main-hip',
    edges: [...MAIN_ROOF_EDGES],
    pitch: ROOF_PITCH,
    overhang: MAIN_OVERHANG_MM,
    rakeOverhang: MAIN_OVERHANG_MM,
    plateHeight: WALL_HEIGHT_MM,
  })
}

function wingRoof(): Roof {
  return createRoof({
    id: 'wing-gable',
    edges: [...WING_ROOF_EDGES],
    pitch: ROOF_PITCH,
    overhang: WING_OVERHANG_MM,
    rakeOverhang: WING_RAKE_OVERHANG_MM,
  })
}

function boxGutterProject(): Project {
  const ground = createFloor('Ground', {
    id: 'ground',
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: loopWalls(GROUND_WALL_CENTERS, 'ground'),
  })
  const upper = createFloor('Upper', {
    id: 'upper',
    elevation: STORY_HEIGHT_MM,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: loopWalls(BLOCK_WALL_CENTERS, 'upper'),
  })
  return {
    ...createEmptyProject({
      name: 'Box gutter harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [
      { ...ground, roofs: [wingRoof()] },
      { ...upper, roofs: [mainRoof()] },
    ],
  }
}

/**
 * Beside the south-east corner of the main roof, looking down into the copper trough where it turns
 * the corner. The fitted view of the whole house draws a trough 1 to 3 pixels wide, so a baseline of
 * that view would pass with the gutters gone (world z is the negative of plan y).
 */
export const BOX_GUTTER_CAMERA_POSE: CameraPose = {
  position: { x: 10800, y: 5950, z: 500 },
  target: { x: 10250, y: 5250, z: 150 },
  near: 100,
  far: 40000,
}

/** The box gutter house fixture, spread into `HARNESS_FIXTURES`. */
export const BOX_GUTTER_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'box-gutter-house': deriveSceneGraph(boxGutterProject()),
} as const
