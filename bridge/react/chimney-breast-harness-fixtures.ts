import {
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  type Point,
  type Project,
  type SceneGraph,
} from '../../core'

// The chimney-breasts scene of the render harness, built through the real derive pipeline: the
// 6000 by 4000 mm room of the roof fixtures with no roof and two stacks, one in the middle of the
// room and one flush against the inner face of the north wall, so the baselines show the floor
// and ceiling cut around a stack that stands free and one that touches the wall.

const ROOM_WIDTH_MM = 6000
const ROOM_DEPTH_MM = 4000
const WALL_HEIGHT_MM = 2700
const WALL_THICKNESS_MM = 114
const STACK_SIDE_MM = 610
const FLOOR_ID = 'demo'
const CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: ROOM_WIDTH_MM, y: 0 },
  { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
  { x: 0, y: ROOM_DEPTH_MM },
]
const NORTH_WALL_INNER_FACE_MM = ROOM_DEPTH_MM - WALL_THICKNESS_MM / 2

function buildChimneyBreastsProject(): Project {
  const walls = CORNERS.map((corner, index) =>
    createWall(corner, CORNERS[(index + 1) % CORNERS.length] as Point, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
  const stack = (id: string, position: Point) =>
    createChimney({ id, position, baseFloorId: FLOOR_ID })
  return {
    ...createEmptyProject({
      name: 'Chimney breast harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [
      createFloor('Chimney breast harness', {
        id: FLOOR_ID,
        defaultCeilingHeight: WALL_HEIGHT_MM,
        walls,
      }),
    ],
    chimneys: [
      stack('center-stack', { x: ROOM_WIDTH_MM / 2, y: ROOM_DEPTH_MM / 2 }),
      stack('flush-stack', {
        x: ROOM_WIDTH_MM / 2,
        y: NORTH_WALL_INNER_FACE_MM - STACK_SIDE_MM / 2,
      }),
    ],
  }
}

/** The chimney breast harness fixtures, spread into `HARNESS_FIXTURES`. */
export const CHIMNEY_BREAST_HARNESS_FIXTURES: Readonly<Record<'chimney-breasts', SceneGraph>> = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'chimney-breasts': deriveSceneGraph(buildChimneyBreastsProject()),
}
