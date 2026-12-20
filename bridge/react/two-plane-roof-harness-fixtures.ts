import {
  createEmptyProject,
  DEFAULT_WALL_THICKNESS_MM,
  createFloor,
  createRoof,
  deriveSceneGraph,
  type Point,
  type Project,
  type Roof,
  type RoofEdgeKind,
} from '../../core'
import { loopWalls } from './roof-harness-fixtures'

// The invented two-story house of the `two-plane-roof-house` scene: a 9000 by 7000 mm main block
// whose upper floor (elevation 3000, plate 2700 above it) has a mansard roof with a flat deck, and
// a one-story wing, 4000 by 4000 mm, on its south side (the low-y side), centered on it. The wing
// has a gambrel roof whose ridge runs north into the main block, so the scene has a level break on
// both roofs, a deck, upper planes on the wing, and valleys from the wing. The roof outlines are the
// plate lines, which lie on the outer wall faces, so the walls run on center lines half a wall
// thickness inside them.

const STORY_HEIGHT_MM = 3000
const WALL_HEIGHT_MM = 2700
const BLOCK_WIDTH_MM = 9000
const BLOCK_DEPTH_MM = 7000
const WING_LEFT_MM = 2500
const WING_RIGHT_MM = 6500
const WING_FRONT_MM = -4000
const OVERHANG_MM = 400
const MANSARD_PITCH = 3
const MANSARD_BREAK_HEIGHT_MM = 2400
const MANSARD_PITCH_ABOVE = 0
const GAMBREL_PITCH = 1.5
const GAMBREL_BREAK_HEIGHT_MM = 1500
const GAMBREL_PITCH_ABOVE = 0.6
const HALF_WALL_MM = DEFAULT_WALL_THICKNESS_MM / 2
const GROUND_FLOOR_ID = 'ground'
const UPPER_FLOOR_ID = 'upper'

/** The block outline, counterclockwise. */
const BLOCK_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: BLOCK_WIDTH_MM, y: 0 },
  { x: BLOCK_WIDTH_MM, y: BLOCK_DEPTH_MM },
  { x: 0, y: BLOCK_DEPTH_MM },
]

/** The center lines of the upper walls: the block outline moved in by half a wall thickness. */
const BLOCK_WALL_CENTERS: readonly Point[] = [
  { x: HALF_WALL_MM, y: HALF_WALL_MM },
  { x: BLOCK_WIDTH_MM - HALF_WALL_MM, y: HALF_WALL_MM },
  { x: BLOCK_WIDTH_MM - HALF_WALL_MM, y: BLOCK_DEPTH_MM - HALF_WALL_MM },
  { x: HALF_WALL_MM, y: BLOCK_DEPTH_MM - HALF_WALL_MM },
]

/**
 * The center lines of the ground walls: the block with the wing on its front wall, counterclockwise,
 * moved in by half a wall thickness.
 */
const GROUND_WALL_CENTERS: readonly Point[] = [
  { x: HALF_WALL_MM, y: HALF_WALL_MM },
  { x: WING_LEFT_MM + HALF_WALL_MM, y: HALF_WALL_MM },
  { x: WING_LEFT_MM + HALF_WALL_MM, y: WING_FRONT_MM + HALF_WALL_MM },
  { x: WING_RIGHT_MM - HALF_WALL_MM, y: WING_FRONT_MM + HALF_WALL_MM },
  { x: WING_RIGHT_MM - HALF_WALL_MM, y: HALF_WALL_MM },
  ...BLOCK_WALL_CENTERS.slice(1),
]

const WING_ROOF_EDGES = [
  { id: 'wing-front', start: { x: WING_LEFT_MM, y: WING_FRONT_MM }, kind: 'gable' },
  { id: 'wing-right', start: { x: WING_RIGHT_MM, y: WING_FRONT_MM }, kind: 'eave' },
  { id: 'wing-wall', start: { x: WING_RIGHT_MM, y: 0 }, kind: 'abutting' },
  { id: 'wing-left', start: { x: WING_LEFT_MM, y: 0 }, kind: 'eave' },
] as const satisfies readonly { id: string; start: Point; kind: RoofEdgeKind }[]

function mansardRoof(): Roof {
  return createRoof({
    id: 'main-mansard',
    edges: BLOCK_CORNERS.map((start, index) => ({ id: `main-${index}`, start, kind: 'eave' })),
    pitch: MANSARD_PITCH,
    overhang: OVERHANG_MM,
    rakeOverhang: OVERHANG_MM,
    plateHeight: WALL_HEIGHT_MM,
    profile: {
      breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: MANSARD_PITCH_ABOVE }],
    },
  })
}

function gambrelRoof(): Roof {
  return createRoof({
    id: 'wing-gambrel',
    edges: [...WING_ROOF_EDGES],
    pitch: GAMBREL_PITCH,
    overhang: OVERHANG_MM,
    rakeOverhang: OVERHANG_MM,
    profile: {
      breaks: [{ height: GAMBREL_BREAK_HEIGHT_MM, pitchAbove: GAMBREL_PITCH_ABOVE }],
    },
  })
}

function twoPlaneRoofProject(): Project {
  const ground = createFloor('Ground', {
    id: GROUND_FLOOR_ID,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: loopWalls(GROUND_WALL_CENTERS, 'ground'),
  })
  const upper = createFloor('Upper', {
    id: UPPER_FLOOR_ID,
    elevation: STORY_HEIGHT_MM,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: loopWalls(BLOCK_WALL_CENTERS, 'upper'),
  })
  return {
    ...createEmptyProject({
      name: 'Two-plane roof harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [
      { ...ground, roofs: [gambrelRoof()] },
      { ...upper, roofs: [mansardRoof()] },
    ],
  }
}

/** The two-plane roof house fixtures, spread into `HARNESS_FIXTURES`. */
export const TWO_PLANE_ROOF_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'two-plane-roof-house': deriveSceneGraph(twoPlaneRoofProject()),
} as const
