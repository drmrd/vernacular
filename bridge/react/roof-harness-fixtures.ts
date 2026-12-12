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
// the baselines show the roof over the walls it shades and the stack through the roof plane.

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

/** The roof and chimney harness fixtures, spread into `HARNESS_FIXTURES`. */
export const ROOF_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'hip-roof': sceneOf({ roof: roofOver(HIP_KINDS) }),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'gable-roof': sceneOf({ roof: roofOver(GABLE_KINDS) }),
  chimney: sceneOf({ chimney: stackAt({ x: ROOM_WIDTH_MM / 2, y: ROOM_DEPTH_MM / 2 }) }),
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'chimney-roof': deriveSceneGraph(buildChimneyRoofProject()),
} as const
