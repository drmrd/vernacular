import { linePath, type WallSceneNode } from '../../core'
import { horizontalWall } from '../scene/wall-test-support'

export const SECOND_WALL_Y = 3000
export const WALL_LENGTH = 4000

function secondWall(): WallSceneNode {
  return horizontalWall({
    id: 'wall:w2',
    path: linePath({ x: 0, y: SECOND_WALL_Y }, { x: WALL_LENGTH, y: SECOND_WALL_Y }),
  })
}

/** Two walls of the same length, one north of the other. */
export function floorWalls(): [WallSceneNode, WallSceneNode] {
  return [horizontalWall(), secondWall()]
}
