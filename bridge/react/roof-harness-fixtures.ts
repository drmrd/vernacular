import {
  createChimney,
  createEmptyProject,
  createFloor,
  createRoof,
  createWall,
  deriveSceneGraph,
  type Chimney,
  type Point,
  type Project,
  type Roof,
  type RoofEdgeKind,
  type SceneGraph,
  type Wall,
} from '../../core'

// Roof and chimney scenes for the render harness, built through the real derive pipeline from
// the public core factories. Each is one room of 6000 by 4000 mm under walls 2700 mm high, so
// the baselines show the roof over the walls it shades and the stack through the roof plane. The
// last scene is a two-story invented house whose roof bodies join.

const ROOM_WIDTH_MM = 6000
const ROOM_DEPTH_MM = 4000
const WALL_HEIGHT_MM = 2700
const FLOOR_ID = 'demo'
const PITCH = 0.5
const EAVE_OVERHANG_MM = 400
const RAKE_OVERHANG_MM = 300
/** The stack through the roof stands this far from the south wall, inside the south plane. */
const STACK_FROM_SOUTH_WALL_MM = 1000
const CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: ROOM_WIDTH_MM, y: 0 },
  { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
  { x: 0, y: ROOM_DEPTH_MM },
]
const SIDES = ['south', 'east', 'north', 'west'] as const
type Side = (typeof SIDES)[number]
const HIP_KINDS: Record<Side, RoofEdgeKind> = {
  south: 'eave',
  east: 'eave',
  north: 'eave',
  west: 'eave',
}
const GABLE_KINDS: Record<Side, RoofEdgeKind> = { ...HIP_KINDS, east: 'gable', west: 'gable' }

function roomWalls(): Wall[] {
  return SIDES.map((id, index) =>
    createWall(CORNERS[index] as Point, CORNERS[(index + 1) % CORNERS.length] as Point, { id }),
  )
}

function roofOver(kinds: Record<Side, RoofEdgeKind>): Roof {
  return createRoof({
    id: 'roof',
    edges: SIDES.map((side, index) => ({
      id: side,
      start: CORNERS[index] as Point,
      kind: kinds[side],
    })),
    pitch: PITCH,
    overhang: EAVE_OVERHANG_MM,
    rakeOverhang: RAKE_OVERHANG_MM,
  })
}

/** The all-eave hip roof of the room, on the wall center lines. */
export function roomHipRoof(): Roof {
  return roofOver(HIP_KINDS)
}

function stackAt(position: Point): Chimney {
  return createChimney({ id: 'stack', position, baseFloorId: FLOOR_ID })
}

interface RoomContents {
  roof?: Roof
  chimney?: Chimney
}

function roomProject({ roof, chimney }: RoomContents): Project {
  const floor = createFloor('Roof harness', {
    id: FLOOR_ID,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: roomWalls(),
  })
  return {
    ...createEmptyProject({
      name: 'Roof harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [roof === undefined ? floor : { ...floor, roofs: [roof] }],
    ...(chimney === undefined ? {} : { chimneys: [chimney] }),
  }
}

/** The room under a hip roof with the stack through its south plane. */
export function buildChimneyRoofProject(): Project {
  return roomProject({
    roof: roofOver(HIP_KINDS),
    chimney: stackAt({ x: ROOM_WIDTH_MM / 2, y: STACK_FROM_SOUTH_WALL_MM }),
  })
}

function sceneOf(contents: RoomContents): SceneGraph {
  return deriveSceneGraph(roomProject(contents))
}

// The invented two-story house of the `joined-roofs` scene. The main block is 10000 by 7000 mm
// under a hip roof, with a 4000 mm wide cross gable on its front (the low-y side), and a one-story
// wing 4000 by 4000 mm on its east side whose own gable roof runs up to the walls of the upper story.
const MAIN_WIDTH_MM = 10000
const MAIN_DEPTH_MM = 7000
const STORY_HEIGHT_MM = 3000
const CROSS_GABLE_LEFT_MM = 3000
const CROSS_GABLE_RIGHT_MM = 7000
const CROSS_GABLE_FRONT_MM = -1000
/** The back end of the cross gable lies at the ridge line of the hip, inside the main roof. */
const CROSS_GABLE_BACK_MM = MAIN_DEPTH_MM / 2
const WING_FRONT_MM = 1500
const WING_BACK_MM = 5500
const WING_LENGTH_MM = 4000
const WING_FAR_MM = MAIN_WIDTH_MM + WING_LENGTH_MM
const GROUND_FLOOR_ID = 'ground'
const UPPER_FLOOR_ID = 'upper'

/** One wall per corner, each running to the next corner and closing the loop. */
export function loopWalls(corners: readonly Point[], prefix: string): Wall[] {
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length] as Point, {
      id: `${prefix}-${index}`,
    }),
  )
}

/** The main block and its front bay under the cross gable, counterclockwise. */
const MAIN_OUTLINE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: CROSS_GABLE_LEFT_MM, y: 0 },
  { x: CROSS_GABLE_LEFT_MM, y: CROSS_GABLE_FRONT_MM },
  { x: CROSS_GABLE_RIGHT_MM, y: CROSS_GABLE_FRONT_MM },
  { x: CROSS_GABLE_RIGHT_MM, y: 0 },
  { x: MAIN_WIDTH_MM, y: 0 },
  { x: MAIN_WIDTH_MM, y: MAIN_DEPTH_MM },
  { x: 0, y: MAIN_DEPTH_MM },
]

const MAIN_ROOF_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: MAIN_WIDTH_MM, y: 0 },
  { x: MAIN_WIDTH_MM, y: MAIN_DEPTH_MM },
  { x: 0, y: MAIN_DEPTH_MM },
]

/** The wing walls, open on the main block side, where the main east wall closes the room. */
const WING_WALLS: readonly Wall[] = [
  createWall(
    { x: MAIN_WIDTH_MM, y: WING_FRONT_MM },
    { x: WING_FAR_MM, y: WING_FRONT_MM },
    { id: 'wing-south' },
  ),
  createWall(
    { x: WING_FAR_MM, y: WING_FRONT_MM },
    { x: WING_FAR_MM, y: WING_BACK_MM },
    { id: 'wing-far' },
  ),
  createWall(
    { x: WING_FAR_MM, y: WING_BACK_MM },
    { x: MAIN_WIDTH_MM, y: WING_BACK_MM },
    { id: 'wing-north' },
  ),
]

function cornersOf(points: readonly Point[], kinds: readonly RoofEdgeKind[], prefix: string) {
  return points.map((start, index) => ({
    id: `${prefix}-${index}`,
    start,
    kind: kinds[index] as RoofEdgeKind,
  }))
}

function houseRoof(id: string, points: readonly Point[], kinds: readonly RoofEdgeKind[]): Roof {
  return createRoof({
    id,
    edges: cornersOf(points, kinds, id),
    pitch: PITCH,
    overhang: EAVE_OVERHANG_MM,
    rakeOverhang: RAKE_OVERHANG_MM,
  })
}

/** The upper floor roofs: the hip over the main block and the cross gable on its front. */
function upperRoofs(): Roof[] {
  const hip = houseRoof('main-hip', MAIN_ROOF_CORNERS, ['eave', 'eave', 'eave', 'eave'])
  const crossGable = houseRoof(
    'cross-gable',
    [
      { x: CROSS_GABLE_LEFT_MM, y: CROSS_GABLE_FRONT_MM },
      { x: CROSS_GABLE_RIGHT_MM, y: CROSS_GABLE_FRONT_MM },
      { x: CROSS_GABLE_RIGHT_MM, y: CROSS_GABLE_BACK_MM },
      { x: CROSS_GABLE_LEFT_MM, y: CROSS_GABLE_BACK_MM },
    ],
    ['gable', 'eave', 'gable', 'eave'],
  )
  return [hip, crossGable]
}

/** The ground floor roof of the wing, which abuts the main wall on its near side. */
function wingRoof(): Roof {
  return houseRoof(
    'wing',
    [
      { x: MAIN_WIDTH_MM, y: WING_FRONT_MM },
      { x: WING_FAR_MM, y: WING_FRONT_MM },
      { x: WING_FAR_MM, y: WING_BACK_MM },
      { x: MAIN_WIDTH_MM, y: WING_BACK_MM },
    ],
    ['eave', 'gable', 'eave', 'abutting'],
  )
}

function joinedRoofsProject(): Project {
  const ground = createFloor('Ground', {
    id: GROUND_FLOOR_ID,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: [...loopWalls(MAIN_OUTLINE, 'ground'), ...WING_WALLS],
  })
  const upper = createFloor('Upper', {
    id: UPPER_FLOOR_ID,
    elevation: STORY_HEIGHT_MM,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: loopWalls(MAIN_OUTLINE, 'upper'),
  })
  return {
    ...createEmptyProject({
      name: 'Joined roof harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [
      { ...ground, roofs: [wingRoof()] },
      { ...upper, roofs: upperRoofs() },
    ],
  }
}

/** The roof and chimney harness fixtures, spread into `HARNESS_FIXTURES`. */
export const ROOF_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'hip-roof': sceneOf({ roof: roofOver(HIP_KINDS) }),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'gable-roof': sceneOf({ roof: roofOver(GABLE_KINDS) }),
  chimney: sceneOf({ chimney: stackAt({ x: ROOM_WIDTH_MM / 2, y: ROOM_DEPTH_MM / 2 }) }),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'chimney-roof': deriveSceneGraph(buildChimneyRoofProject()),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'joined-roofs': deriveSceneGraph(joinedRoofsProject()),
} as const
