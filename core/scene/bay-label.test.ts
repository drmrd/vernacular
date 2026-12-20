import { describe, expect, it } from 'vitest'
import { southBay, houseFloor, houseProject } from '../bay/bay-house-test-support'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { LabelContext } from '../elements/element-label'
import { bayLabel } from './bay-label'
import type { BaySceneNode } from './bay-scene-node'
import { elementLabels } from './element-labels'
import { deriveSceneGraph } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

function bayNode(bayId: string): BaySceneNode {
  return sceneNode<BaySceneNode>(
    {
      id: `bay:${bayId}`,
      kind: 'bay',
      floorId: 'ground',
      hostWallId: 'south',
      outline: [],
      span: { from: 2800, to: 5200 },
      values: southBay({ id: bayId }),
      fits: true,
      hostThickness: 150,
    },
    { kind: 'bay', id: bayId },
  )
}

const siblings = [bayNode('bay-a'), bayNode('bay-b')]
const context: LabelContext<BaySceneNode> = { siblings }

describe('bayLabel', () => {
  it('names the first bay of a floor "Bay window 1"', () => {
    expect(bayLabel(siblings[0]!, 0, context)).toBe('Bay window 1')
  })

  it('numbers the second bay of the floor 2', () => {
    expect(bayLabel(siblings[1]!, 1, context)).toBe('Bay window 2')
  })
})

describe('the labels of a graph with two bays on one floor', () => {
  it('name them "Bay window 1" and "Bay window 2" in the order of the record', () => {
    const floor = houseFloor([
      southBay({ id: 'bay-a', position: 1500 }),
      southBay({ id: 'bay-b', position: 6000 }),
    ])

    const labels = elementLabels(deriveSceneGraph(houseProject(floor)), BUILTIN_ELEMENT_KINDS)

    expect(labels.get('bay:bay-a')).toBe('Bay window 1')
    expect(labels.get('bay:bay-b')).toBe('Bay window 2')
  })

  it('give a bay that is set aside its number too, so that the numbers do not move', () => {
    const floor = houseFloor([
      southBay({ id: 'bay-a', width: 7800 }),
      southBay({ id: 'bay-b', position: 6000 }),
    ])

    const labels = elementLabels(deriveSceneGraph(houseProject(floor)), BUILTIN_ELEMENT_KINDS)

    expect(labels.get('bay:bay-a')).toBe('Bay window 1')
    expect(labels.get('bay:bay-b')).toBe('Bay window 2')
  })
})
