import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import { dimensionLabel } from './dimension-label'
import type { DimensionSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

function dimension(id: string): DimensionSceneNode {
  return sceneNode<DimensionSceneNode>({
    id: `dimension:${id}`,
    kind: 'dimension',
    floorId: 'g',
    start: { x: 0, y: 0 },
    end: { x: 3000, y: 0 },
    offset: 300,
    length: 3000,
  })
}

const siblings = [dimension('a'), dimension('b')]
const context: LabelContext<DimensionSceneNode> = { siblings }

describe('dimensionLabel', () => {
  it('numbers the first dimension from 1', () => {
    expect(dimensionLabel(siblings[0]!, 0, context)).toBe('Dimension 1')
  })

  it('numbers the second dimension 2', () => {
    expect(dimensionLabel(siblings[1]!, 1, context)).toBe('Dimension 2')
  })
})
