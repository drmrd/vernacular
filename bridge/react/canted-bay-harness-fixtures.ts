import {
  createEmptyProject,
  createFloor,
  createRoof,
  createWall,
  deriveSceneGraph,
  type Point,
  type Project,
  type Roof,
  type RoofEdgeKind,
  type Wall,
} from '../../core'

// The invented two-story house of the `canted-bay-roof` scene: a 6000 by 4000 mm block with a
// canted bay on the front (the low-y side) of its ground floor. The bay has its own hip roof
// whose back edge abuts the main wall, which keeps rising above it to the upper floor's hip roof.

const STORY_HEIGHT_MM = 3000
const WALL_HEIGHT_MM = 2700
const BLOCK_WIDTH_MM = 6000
const BLOCK_DEPTH_MM = 4000
const BAY_BACK_LEFT_MM = 1800
const BAY_FRONT_LEFT_MM = 2400
const BAY_FRONT_RIGHT_MM = 3600
const BAY_BACK_RIGHT_MM = 4200
const BAY_FRONT_MM = -600
const PITCH = 0.5
const BAY_EAVE_OVERHANG_MM = 300
const BAY_RAKE_OVERHANG_MM = 300
const MAIN_EAVE_OVERHANG_MM = 400
const MAIN_RAKE_OVERHANG_MM = 300
const GROUND_FLOOR_ID = 'ground'
const UPPER_FLOOR_ID = 'upper'

/** The block outline, counterclockwise. */
const BLOCK_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: BLOCK_WIDTH_MM, y: 0 },
  { x: BLOCK_WIDTH_MM, y: BLOCK_DEPTH_MM },
  { x: 0, y: BLOCK_DEPTH_MM },
]

/** The ground outline: the block with the canted bay on its front wall, counterclockwise. */
const GROUND_OUTLINE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: BAY_BACK_LEFT_MM, y: 0 },
  { x: BAY_FRONT_LEFT_MM, y: BAY_FRONT_MM },
  { x: BAY_FRONT_RIGHT_MM, y: BAY_FRONT_MM },
  { x: BAY_BACK_RIGHT_MM, y: 0 },
  { x: BLOCK_WIDTH_MM, y: 0 },
  { x: BLOCK_WIDTH_MM, y: BLOCK_DEPTH_MM },
  { x: 0, y: BLOCK_DEPTH_MM },
]

const BAY_ROOF_CORNERS: readonly Point[] = [
  { x: BAY_BACK_LEFT_MM, y: 0 },
  { x: BAY_FRONT_LEFT_MM, y: BAY_FRONT_MM },
  { x: BAY_FRONT_RIGHT_MM, y: BAY_FRONT_MM },
  { x: BAY_BACK_RIGHT_MM, y: 0 },
]
const BAY_ROOF_EDGES = [
  { id: 'bay-left', kind: 'eave' },
  { id: 'bay-front', kind: 'eave' },
  { id: 'bay-right', kind: 'eave' },
  { id: 'bay-wall', kind: 'abutting' },
] as const satisfies readonly { id: string; kind: RoofEdgeKind }[]

function loopWalls(corners: readonly Point[], prefix: string): Wall[] {
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length] as Point, {
      id: `${prefix}-${index}`,
    }),
  )
}

function bayRoof(): Roof {
  return createRoof({
    id: 'bay',
    edges: BAY_ROOF_EDGES.map(({ id, kind }, index) => ({
      id,
      start: BAY_ROOF_CORNERS[index] as Point,
      kind,
    })),
    pitch: PITCH,
    overhang: BAY_EAVE_OVERHANG_MM,
    rakeOverhang: BAY_RAKE_OVERHANG_MM,
  })
}

function mainRoof(): Roof {
  return createRoof({
    id: 'main',
    edges: BLOCK_CORNERS.map((start, index) => ({ id: `main-${index}`, start, kind: 'eave' })),
    pitch: PITCH,
    overhang: MAIN_EAVE_OVERHANG_MM,
    rakeOverhang: MAIN_RAKE_OVERHANG_MM,
  })
}

function cantedBayProject(): Project {
  const ground = createFloor('Ground', {
    id: GROUND_FLOOR_ID,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: loopWalls(GROUND_OUTLINE, 'ground'),
  })
  const upper = createFloor('Upper', {
    id: UPPER_FLOOR_ID,
    elevation: STORY_HEIGHT_MM,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: loopWalls(BLOCK_CORNERS, 'upper'),
  })
  return {
    ...createEmptyProject({
      name: 'Canted bay harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [
      { ...ground, roofs: [bayRoof()] },
      { ...upper, roofs: [mainRoof()] },
    ],
  }
}

/** The canted bay harness fixtures, spread into `HARNESS_FIXTURES`. */
export const CANTED_BAY_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'canted-bay-roof': deriveSceneGraph(cantedBayProject()),
} as const
