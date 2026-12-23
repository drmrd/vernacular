import {
  createBay,
  createEmptyProject,
  createFloor,
  deriveSceneGraph,
  type Point,
  type Project,
} from '../../core'
import { loopWalls } from './roof-harness-fixtures'

// The invented one-story house of the `bay-and-bow` scene: a 6000 by 4000 mm block with a canted
// bay on its front wall (the low-y side), under a head of host wall, and a bow window of five
// facets on its east wall. Both bays project outward, to the right of their counterclockwise walls.

const WALL_HEIGHT_MM = 2700
const BLOCK_WIDTH_MM = 6000
const BLOCK_DEPTH_MM = 4000
const BAY_HEAD_HEIGHT_MM = 2400
const FLOOR_ID = 'ground'
// `loopWalls` names each wall by the floor id and the index of its start corner.
const FRONT_WALL_ID = `${FLOOR_ID}-0`
const EAST_WALL_ID = `${FLOOR_ID}-1`

/** The block outline, counterclockwise. */
const BLOCK_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: BLOCK_WIDTH_MM, y: 0 },
  { x: BLOCK_WIDTH_MM, y: BLOCK_DEPTH_MM },
  { x: 0, y: BLOCK_DEPTH_MM },
]

function bayAndBowProject(): Project {
  const cantedBay = {
    ...createBay({
      id: 'canted',
      type: 'canted-bay',
      hostWallId: FRONT_WALL_ID,
      position: BLOCK_WIDTH_MM / 2,
      side: 'negative',
    }),
    headHeight: BAY_HEAD_HEIGHT_MM,
  }
  const bowWindow = createBay({
    id: 'bow',
    type: 'bow-window',
    hostWallId: EAST_WALL_ID,
    position: BLOCK_DEPTH_MM / 2,
    side: 'negative',
  })
  const floor = createFloor('Ground', {
    id: FLOOR_ID,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: loopWalls(BLOCK_CORNERS, FLOOR_ID),
  })
  return {
    ...createEmptyProject({
      name: 'Bay and bow harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [{ ...floor, bays: [cantedBay, bowWindow] }],
  }
}

/** The bay and bow harness fixtures, spread into `HARNESS_FIXTURES`. */
export const BAY_AND_BOW_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'bay-and-bow': deriveSceneGraph(bayAndBowProject()),
} as const
