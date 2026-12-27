import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  createPorch,
  createWall,
  deriveSceneGraph,
  type Point,
  type Porch,
  type PorchSupports,
  type Project,
  type Roof,
  type SceneGraph,
  type Wall,
} from '../../core'
import { roomHipRoof } from './roof-harness-fixtures'

// Porch scenes for the render harness, built through the real derive pipeline from the public
// core factories. Each stands against the south wall of the room of the roof fixtures (6000 by
// 4000 mm under walls 2700 mm high), on a site whose grade lies below the floor, so the
// baselines show the porch parts a flight of steps has to reach down to the ground.

const ROOM_WIDTH_MM = 6000
const ROOM_DEPTH_MM = 4000
const WALL_HEIGHT_MM = 2700
const FLOOR_ID = 'demo'
const GRADE_BELOW_FLOOR_MM = 600
const DECK_DROP_MM = 150
const STEPS_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280
const PORCH_WIDTH_MM = 6000
const PORCH_DEPTH_MM = 2400
const COLUMN_WIDTH_MM = 150
const MAXIMUM_COLUMN_SPACING_MM = 2400
const PIER_HEIGHT_MM = 750
const PIER_WIDTH_MM = 400
const RAILING_HEIGHT_MM = 750
const ROOF_PITCH = 0.25
const ROOF_OVERHANG_MM = 300
const STOOP_WIDTH_MM = 1800
const STOOP_DEPTH_MM = 1200
const STOOP_SIDE_STEPS_WIDTH_MM = 900
const JOINED_PORCH_LEFT_MM = 1000
const JOINED_PORCH_WIDTH_MM = 4000
const WRAP_DEPTH_MM = 2000
/** Low enough that the porch roof meets the wall below the eave of the hip roof over the room. */
const WRAP_PLATE_HEIGHT_MM = 2000
const ROUND_COLUMNS_ON_PIERS: PorchSupports = {
  shape: 'round',
  columnWidth: COLUMN_WIDTH_MM,
  maximumSpacing: MAXIMUM_COLUMN_SPACING_MM,
  pierHeight: PIER_HEIGHT_MM,
  pierWidth: PIER_WIDTH_MM,
}
const ROOM_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: ROOM_WIDTH_MM, y: 0 },
  { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
  { x: 0, y: ROOM_DEPTH_MM },
]
const WALL_NAMES = ['south', 'east', 'north', 'west'] as const

function roomWalls(): Wall[] {
  return WALL_NAMES.map((id, index) =>
    createWall(
      ROOM_CORNERS[index] as Point,
      ROOM_CORNERS[(index + 1) % ROOM_CORNERS.length] as Point,
      { id },
    ),
  )
}

/**
 * The corners of a rectangle on the south wall, counterclockwise from its southwest corner: the
 * south edge faces the yard and the north edge lies on the wall.
 */
export function southWallEdges(left: number, width: number, depth: number) {
  const right = left + width
  return [
    { id: 'south', start: { x: left, y: -depth } },
    { id: 'east', start: { x: right, y: -depth } },
    { id: 'north', start: { x: right, y: 0 }, kind: 'attached' as const },
    { id: 'west', start: { x: left, y: 0 } },
  ]
}

function projectWith(porch: Porch, roofs: Roof[] = []): Project {
  const floor = createFloor('Porch harness', {
    id: FLOOR_ID,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: roomWalls(),
  })
  return {
    ...createEmptyProject({
      name: 'Porch harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [{ ...floor, porches: [porch], ...(roofs.length > 0 ? { roofs } : {}) }],
    site: { gradeElevation: -GRADE_BELOW_FLOOR_MM },
  }
}

/** The scene of a porch on the south wall of the room, with the roofs of the room. */
export function sceneOf(porch: Porch, roofs: Roof[] = []): SceneGraph {
  return deriveSceneGraph(projectWith(porch, roofs), BUILTIN_ELEMENT_KINDS)
}

/** A full-width porch with round columns on piers, a railing, one flight, and a hip roof. */
function widePorch(): Porch {
  return createPorch({
    id: 'porch',
    edges: southWallEdges(0, PORCH_WIDTH_MM, PORCH_DEPTH_MM),
    deckDrop: DECK_DROP_MM,
    supports: {
      shape: 'round',
      columnWidth: COLUMN_WIDTH_MM,
      maximumSpacing: MAXIMUM_COLUMN_SPACING_MM,
      pierHeight: PIER_HEIGHT_MM,
      pierWidth: PIER_WIDTH_MM,
    },
    railing: { height: RAILING_HEIGHT_MM },
    steps: [
      {
        edgeId: 'south',
        position: PORCH_WIDTH_MM / 2,
        width: STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
      },
    ],
    roof: { pitch: ROOF_PITCH, overhang: ROOF_OVERHANG_MM },
  })
}

/** The project of the full-width porch fixture, for the scenes that place steps on it. */
export function widePorchProject(): Project {
  return projectWith(widePorch())
}

/** A small deck at the middle of the south wall with one flight and nothing above it. */
function stoop(): Porch {
  return createPorch({
    id: 'porch-stoop',
    edges: southWallEdges((ROOM_WIDTH_MM - STOOP_WIDTH_MM) / 2, STOOP_WIDTH_MM, STOOP_DEPTH_MM),
    deckDrop: DECK_DROP_MM,
    steps: [
      {
        edgeId: 'south',
        position: STOOP_WIDTH_MM / 2,
        width: STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
      },
    ],
  })
}

/**
 * The stoop as a masonry deck with its south flight in masonry, and a second flight on its east side
 * that names no material and so is wood.
 */
function mixedMaterialsStoop(): Porch {
  return createPorch({
    id: 'porch-mixed-materials',
    edges: southWallEdges((ROOM_WIDTH_MM - STOOP_WIDTH_MM) / 2, STOOP_WIDTH_MM, STOOP_DEPTH_MM),
    deckDrop: DECK_DROP_MM,
    deckMaterial: 'masonry',
    steps: [
      {
        edgeId: 'south',
        position: STOOP_WIDTH_MM / 2,
        width: STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
        material: 'masonry',
      },
      {
        edgeId: 'east',
        position: STOOP_DEPTH_MM / 2,
        width: STOOP_SIDE_STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
      },
    ],
  })
}

/**
 * A porch on the south wall with round columns on piers and one flight at the middle of its
 * front. Its roof takes the wall height as its plate, so when that lies above the eave of a roof
 * over the room, the porch roof runs on into that roof.
 */
export function roofedSouthWallPorch(left: number, width: number, depth: number): Porch {
  return createPorch({
    id: 'porch',
    edges: southWallEdges(left, width, depth),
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
        position: width / 2,
        width: STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
      },
    ],
    roof: { pitch: ROOF_PITCH, overhang: ROOF_OVERHANG_MM },
  })
}

/** A porch 4000 mm wide that meets the hip roof over the room along two valleys. */
function joinedPorch(): Porch {
  return roofedSouthWallPorch(JOINED_PORCH_LEFT_MM, JOINED_PORCH_WIDTH_MM, PORCH_DEPTH_MM)
}

/**
 * The corners of a porch that wraps the south-west corner of the room, counterclockwise from its
 * outer corner: the south arm runs the length of the south wall and the west arm the length of the
 * west wall, both `WRAP_DEPTH_MM` deep.
 */
function southWestWrapEdges() {
  return [
    { id: 'south', start: { x: -WRAP_DEPTH_MM, y: -WRAP_DEPTH_MM } },
    { id: 'east-end', start: { x: ROOM_WIDTH_MM, y: -WRAP_DEPTH_MM } },
    { id: 'south-wall', start: { x: ROOM_WIDTH_MM, y: 0 }, kind: 'attached' as const },
    { id: 'west-wall', start: { x: 0, y: 0 }, kind: 'attached' as const },
    { id: 'north-end', start: { x: 0, y: ROOM_DEPTH_MM } },
    { id: 'west', start: { x: -WRAP_DEPTH_MM, y: ROOM_DEPTH_MM } },
  ]
}

/**
 * An L-shaped porch around the south-west corner of the room with round columns on piers, a
 * railing, and one flight at the middle of the south wall. It has no roof, so the deck and the
 * corner show from above.
 */
export function lShapedPorch(): Porch {
  return createPorch({
    id: 'porch',
    edges: southWestWrapEdges(),
    deckDrop: DECK_DROP_MM,
    supports: ROUND_COLUMNS_ON_PIERS,
    railing: { height: RAILING_HEIGHT_MM },
    steps: [
      {
        edgeId: 'south',
        position: WRAP_DEPTH_MM + ROOM_WIDTH_MM / 2,
        width: STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
      },
    ],
  })
}

/**
 * The L-shaped porch under a hip roof that turns the corner, with its plate low enough that the
 * porch roof meets both walls below the eave of the hip roof over the room.
 */
function roofedWrapAroundPorch(): Porch {
  return {
    ...lShapedPorch(),
    plateHeight: WRAP_PLATE_HEIGHT_MM,
    roof: { pitch: ROOF_PITCH, overhang: ROOF_OVERHANG_MM },
  }
}

/** The porch harness fixtures, spread into `HARNESS_FIXTURES`. */
export const PORCH_HARNESS_FIXTURES = {
  porch: sceneOf(widePorch()),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-stoop': sceneOf(stoop()),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-mixed-materials': sceneOf(mixedMaterialsStoop()),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-roof-join': sceneOf(joinedPorch(), [roomHipRoof()]),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-l-shaped': sceneOf(lShapedPorch()),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-wrap-around': sceneOf(roofedWrapAroundPorch(), [roomHipRoof()]),
} as const
