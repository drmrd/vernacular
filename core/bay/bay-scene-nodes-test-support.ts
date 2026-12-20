import { linePath } from '../geometry/wall-path'
import type { OpeningSceneNode, WallSceneNode } from '../scene/scene-graph'
import { sceneNode } from '../scene/scene-node-test-support'
import {
  HOUSE_FLOOR_ID,
  HOUSE_WALL_THICKNESS_MM,
  SAMPLE_BAY_CENTER_CORNERS,
  houseWalls,
} from './bay-house-test-support'

const BAY = { kind: 'bay', id: 'bay-1' }
const STORY_HEIGHT_MM = 2700
const BAY_FROM_MM = 2800
const BAY_TO_MM = 5200
const WINDOW_WIDTH_MM = 900
const WINDOW_HEIGHT_MM = 1500
const WINDOW_SILL_MM = 600

const wallFields = {
  kind: 'wall',
  floorId: HOUSE_FLOOR_ID,
  thickness: HOUSE_WALL_THICKNESS_MM,
  height: STORY_HEIGHT_MM,
} as const

/**
 * The wall nodes of the house with the sample bay, built by hand so that a test of a view does not
 * depend on derivation: four drawn walls, the south one open from 2800 to 5200, and three facets.
 */
export function bayHouseWallNodes(): WallSceneNode[] {
  const drawn = houseWalls().map(({ id, start, end }) =>
    sceneNode<WallSceneNode>({
      ...wallFields,
      id: `wall:${id}`,
      path: linePath(start, end),
      ...(id === 'south' ? { openStretches: [{ from: BAY_FROM_MM, to: BAY_TO_MM }] } : {}),
    }),
  )
  const facets = SAMPLE_BAY_CENTER_CORNERS.slice(1).map((corner, index) =>
    sceneNode<WallSceneNode>(
      {
        ...wallFields,
        id: `wall:bay:bay-1:facet:${index}`,
        path: linePath(SAMPLE_BAY_CENTER_CORNERS[index] ?? corner, corner),
      },
      BAY,
    ),
  )
  return [...drawn, ...facets]
}

/** The window in the front facet: 900 wide in the middle of 1200, sill at 600, head at 2100. */
export function frontWindowNode(): OpeningSceneNode {
  const [, west, east] = SAMPLE_BAY_CENTER_CORNERS
  if (west === undefined || east === undefined) throw new Error('the sample bay has a front')
  return sceneNode<OpeningSceneNode>(
    {
      id: 'opening:bay:bay-1:window:1',
      kind: 'opening',
      floorId: HOUSE_FLOOR_ID,
      type: 'double-hung-window',
      hostWallId: 'bay:bay-1:facet:1',
      center: { x: (west.x + east.x) / 2, y: west.y },
      along: { x: 1, y: 0 },
      normal: { x: 0, y: 1 },
      width: WINDOW_WIDTH_MM,
      height: WINDOW_HEIGHT_MM,
      sillHeight: WINDOW_SILL_MM,
      hostThickness: HOUSE_WALL_THICKNESS_MM,
      orientation: { hinge: 'start', facing: 'negative' },
      roomSide: 'positive',
    },
    BAY,
  )
}
