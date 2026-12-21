import { describe, expect, it } from 'vitest'
import {
  BAY_KIND_ID,
  BUILTIN_ELEMENT_KINDS,
  DEFAULT_METRIC_PREFERENCES,
  elementLabels,
} from '../../../core'
import { houseFloor, houseProject } from '../../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import { bayNodesOfHouse } from '../../../core/scene/bay-scene-node-test-support'
import { deriveSceneGraph } from '../../../core/scene/scene-graph'
import { overlayEntities } from '../../plan/overlay-entities'
import { BUILTIN_ELEMENT_EDITORS } from '../builtin-editors'
import { bayEditor } from './bay-editor'

const BOW = sampleBowBay({ side: 'negative' })

describe('the editor entry of the bay, for a bow', () => {
  it('reads the width and the depth at the outer face of the drawn walls', () => {
    const [node] = bayNodesOfHouse(BOW)

    expect(bayEditor.measure?.(node!, DEFAULT_METRIC_PREFERENCES)).toBe(
      ', 2.44 m wide, 43.1 cm deep',
    )
  })

  it('speaks the name of the bow and its size at the outer face in the accessible overlay', () => {
    const graph = deriveSceneGraph(houseProject(houseFloor([BOW])))

    const entities = overlayEntities({
      graph,
      kinds: BUILTIN_ELEMENT_KINDS,
      editors: BUILTIN_ELEMENT_EDITORS,
      hiddenNodeIds: new Set(),
      labels: elementLabels(graph, BUILTIN_ELEMENT_KINDS),
      selectedKeys: new Set(),
      preferences: DEFAULT_METRIC_PREFERENCES,
    })

    expect(entities.find(({ kind }) => kind === BAY_KIND_ID)?.label).toBe(
      'Bow window 1, 2.44 m wide, 43.1 cm deep',
    )
  })
})
