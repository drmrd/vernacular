import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import { chimneyLabel } from './chimney-label'
import type { ChimneySceneNode } from './chimney-scene-node'
import { sceneNode } from './scene-node-test-support'

function stackNode(chimneyId: string): ChimneySceneNode {
  return sceneNode<ChimneySceneNode>(
    {
      id: `chimney:${chimneyId}:floor-first`,
      kind: 'chimney',
      chimneyId,
      floorId: 'floor-first',
      corners: [
        { x: 0, y: 0 },
        { x: 600, y: 0 },
        { x: 600, y: 300 },
        { x: 0, y: 300 },
      ],
      bottom: 0,
      top: 6000,
      surface: { kind: 'chimney', chimneyId },
      roofOver: false,
    },
    { kind: 'chimney', id: chimneyId },
  )
}

const siblings = [stackNode('stack-a'), stackNode('stack-b')]
const context: LabelContext<ChimneySceneNode> = { siblings }

describe('chimneyLabel', () => {
  it('numbers the first stack from 1', () => {
    expect(chimneyLabel(siblings[0]!, 0, context)).toBe('Chimney 1')
  })

  it('numbers the second stack 2', () => {
    expect(chimneyLabel(siblings[1]!, 1, context)).toBe('Chimney 2')
  })
})
