import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import type { UnderlaySceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'
import { underlayLabel } from './underlay-label'

function underlay(id: string): UnderlaySceneNode {
  return sceneNode<UnderlaySceneNode>({
    id: `underlay:${id}`,
    kind: 'underlay',
    floorId: 'g',
    source: { kind: 'raster', image: { scope: 'project', contentHash: 'deadbeef' } },
    width: 100,
    height: 80,
    placement: { offset: { x: 0, y: 0 }, millimetersPerPixel: 10, rotation: 0 },
    opacity: 1,
    visible: true,
  })
}

const siblings = [underlay('a'), underlay('b')]
const context: LabelContext<UnderlaySceneNode> = { siblings }

describe('underlayLabel', () => {
  it('numbers the first underlay from 1', () => {
    expect(underlayLabel(siblings[0]!, 0, context)).toBe('Underlay 1')
  })

  it('numbers the second underlay 2', () => {
    expect(underlayLabel(siblings[1]!, 1, context)).toBe('Underlay 2')
  })
})
