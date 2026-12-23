import { describe, expect, it } from 'vitest'
import { southBay, houseFloor, houseProject } from '../bay/bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { LabelContext } from '../elements/element-label'
import { bayLabel } from './bay-label'
import type { BaySceneNode } from './bay-scene-node'
import { elementLabels } from './element-labels'
import { deriveSceneGraph } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

function bayNode(bayId: string, values: Bay = southBay({ id: bayId })): BaySceneNode {
  return sceneNode<BaySceneNode>(
    {
      id: `bay:${bayId}`,
      kind: 'bay',
      floorId: 'ground',
      hostWallId: 'south',
      outline: [],
      span: { from: 2800, to: 5200 },
      values,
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

describe('the labels of bays of different forms', () => {
  it('count all the bays of a floor in one run, and name each by its form', () => {
    const floor = houseFloor([
      southBay({ id: 'bay-a', position: 1500 }),
      sampleBowBay({ id: 'bay-b', side: 'negative', position: 4100 }),
      sampleBoxBay({ id: 'bay-c', side: 'negative', position: 6700 }),
    ])

    const labels = elementLabels(deriveSceneGraph(houseProject(floor)), BUILTIN_ELEMENT_KINDS)

    expect(labels.get('bay:bay-a')).toBe('Bay window 1')
    expect(labels.get('bay:bay-b')).toBe('Bow window 2')
    expect(labels.get('bay:bay-c')).toBe('Bay window 3')
  })

  it('names a bow "Bow window" with the number of its place among the bays of the floor', () => {
    const bow = bayNode('bay-b', sampleBowBay({ id: 'bay-b', side: 'negative' }))
    const bowSiblings = [bayNode('bay-a'), bow]

    expect(bayLabel(bow, 1, { siblings: bowSiblings })).toBe('Bow window 2')
  })
})
