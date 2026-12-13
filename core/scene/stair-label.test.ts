import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import type { StairRunType } from '../model/types'
import type { StairSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'
import { stairLabel } from './stair-label'

function stair(id: string, runType: StairRunType): StairSceneNode {
  return sceneNode<StairSceneNode>({
    id: `stair:${id}`,
    kind: 'stair',
    floorId: 'g',
    runType,
    position: { x: 0, y: 0 },
    width: 900,
    length: 3000,
    rotation: 0,
    wellFloorId: 'g',
  })
}

const siblings = [stair('a', 'straight'), stair('b', 'l-turn'), stair('c', 'straight')]
const context: LabelContext<StairSceneNode> = { siblings }

describe('stairLabel', () => {
  it('names the run type of the first stair and numbers it 1 within that type', () => {
    expect(stairLabel(siblings[0]!, 0, context)).toBe('Straight Stair 1')
  })

  it('starts the numbering of another run type at 1', () => {
    expect(stairLabel(siblings[1]!, 1, context)).toBe('L Turn Stair 1')
  })

  it('continues the numbering of a run type past a stair of another run type', () => {
    expect(stairLabel(siblings[2]!, 2, context)).toBe('Straight Stair 2')
  })
})
