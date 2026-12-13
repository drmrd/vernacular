import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import { linePath } from '../geometry/wall-path'
import type { WallSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'
import { wallLabel } from './wall-label'

function wall(id: string): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: `wall:${id}`,
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: 0 }, { x: 3000, y: 0 }),
    thickness: 200,
  })
}

const siblings = [wall('a'), wall('b')]
const context: LabelContext<WallSceneNode> = { siblings }

describe('wallLabel', () => {
  it('numbers the first wall from 1', () => {
    expect(wallLabel(siblings[0]!, 0, context)).toBe('Wall 1')
  })

  it('numbers the second wall 2', () => {
    expect(wallLabel(siblings[1]!, 1, context)).toBe('Wall 2')
  })
})
