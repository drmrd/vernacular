import { describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES } from '../../../core'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import { bayNodesOfHouse } from '../../../core/scene/bay-scene-node-test-support'
import { bayEditor } from './bay-editor'

const BOW = sampleBowBay({ side: 'negative' })

describe('the editor entry of the bay, for a bow', () => {
  it('reads the width and the depth at the outer face of the drawn walls', () => {
    const [node] = bayNodesOfHouse(BOW)

    expect(bayEditor.measure?.(node!, DEFAULT_METRIC_PREFERENCES)).toBe(
      ', 2.44 m wide, 43.1 cm deep',
    )
  })
})
