import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS, DEFAULT_METRIC_PREFERENCES, elementLabels } from '../../core'
import { bayHouseWallNodes, frontWindowNode } from '../../core/bay/bay-scene-nodes-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { BUILTIN_ELEMENT_EDITORS } from '../elements/builtin-editors'
import { overlayEntities } from './overlay-entities'

describe('overlayEntities on a floor with a bay', () => {
  it('lists the drawn walls and no facet or window of the bay', () => {
    const graph = sceneGraph({ walls: bayHouseWallNodes(), openings: [frontWindowNode()] })

    const entities = overlayEntities({
      graph,
      kinds: BUILTIN_ELEMENT_KINDS,
      editors: BUILTIN_ELEMENT_EDITORS,
      hiddenNodeIds: new Set(),
      labels: elementLabels(graph, BUILTIN_ELEMENT_KINDS),
      selectedKeys: new Set(),
      preferences: DEFAULT_METRIC_PREFERENCES,
    })

    expect(entities.map(({ id, label }) => [id, label])).toEqual([
      ['wall:south', 'Wall 1, 8.00 m'],
      ['wall:east', 'Wall 2, 6.00 m'],
      ['wall:north', 'Wall 3, 8.00 m'],
      ['wall:west', 'Wall 4, 6.00 m'],
    ])
  })
})
