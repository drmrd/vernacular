import { describe, expect, it } from 'vitest'
import type { Bay } from '../../../core/model/bay'
import {
  BAY_KIND_ID,
  BUILTIN_ELEMENT_KINDS,
  DEFAULT_METRIC_PREFERENCES,
  elementLabels,
} from '../../../core'
import {
  expectPoint,
  houseFloor,
  houseProject,
  SAMPLE_BAY_CENTER_CORNERS,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import { bayNodesOfHouse } from '../../../core/scene/bay-scene-node-test-support'
import { deriveSceneGraph } from '../../../core/scene/scene-graph'
import { overlayEntities } from '../../plan/overlay-entities'
import { BUILTIN_ELEMENT_EDITORS } from '../builtin-editors'
import { bayEditor } from './bay-editor'

function onlyNode(bay: Bay) {
  const [node] = bayNodesOfHouse(bay)
  if (node === undefined) throw new Error('the house has no bay node')
  return node
}

describe('the editor entry of the bay', () => {
  it('is the entry of the bay kind in the built-in editors', () => {
    expect(bayEditor.kind).toBe(BAY_KIND_ID)
    expect(BUILTIN_ELEMENT_EDITORS.editor(BAY_KIND_ID)).toBe(bayEditor)
  })

  describe('measure', () => {
    it('reads the width and the depth at the outer face', () => {
      // The outer width is 2400 + 75 (tan 22.5 + tan 22.5) = 2462.13, which reads 2.46 m.
      expect(bayEditor.measure?.(onlyNode(southBay()), DEFAULT_METRIC_PREFERENCES)).toBe(
        ', 2.46 m wide, 60.0 cm deep',
      )
    })

    it('reads a box bay by the faces of its square sides', () => {
      // 1800 + 2 x 75 = 1950 wide; the depth 450 + 75 - 75 stays 450.
      const node = onlyNode(sampleBoxBay({ side: 'negative' }))

      expect(bayEditor.measure?.(node, DEFAULT_METRIC_PREFERENCES)).toBe(
        ', 1.95 m wide, 45.0 cm deep',
      )
    })

    it('reads the facet walls when they are thinner than the host wall, not the centerlines', () => {
      // f = 50: the outer width is 2391.42 (2.39 m) and the outer depth 600 + 50 - 75 = 575.
      const node = onlyNode(southBay({ wallThickness: 100 }))

      expect(bayEditor.measure?.(node, DEFAULT_METRIC_PREFERENCES)).toBe(
        ', 2.39 m wide, 57.5 cm deep',
      )
    })
  })

  describe('anchor', () => {
    it('sits in the middle of the front facet', () => {
      expectPoint(bayEditor.anchor?.(onlyNode(southBay())), { x: 4000, y: -600 })
    })

    it('sits in the middle of the stretch of a bay that is set aside', () => {
      // Wider than the wall allows, so its two points lie on the wall: 4000 +- 4500 is 0 to 8500.
      const node = onlyNode(southBay({ width: 9000 }))

      expect(node.fits).toBe(false)
      expectPoint(bayEditor.anchor?.(node), { x: 4000, y: 0 })
    })
  })

  describe('move ghost', () => {
    it('draws the projection of the bay at its centerlines as a closed loop', () => {
      const ghost = bayEditor.moveGhost?.(onlyNode(southBay())) ?? []

      const corners = SAMPLE_BAY_CENTER_CORNERS
      expect(ghost).toHaveLength(corners.length)
      ghost.forEach((segment, index) => {
        expectPoint(segment.start, corners[index] ?? { x: Number.NaN, y: Number.NaN })
        expectPoint(segment.end, corners[(index + 1) % corners.length] ?? { x: Number.NaN, y: 0 })
      })
    })
  })
})

describe('the accessible overlay of a house with a bay', () => {
  function labelOfBayProxy(): string | undefined {
    const graph = deriveSceneGraph(houseProject(houseFloor([southBay()])))
    const entities = overlayEntities({
      graph,
      kinds: BUILTIN_ELEMENT_KINDS,
      editors: BUILTIN_ELEMENT_EDITORS,
      hiddenNodeIds: new Set(),
      labels: elementLabels(graph, BUILTIN_ELEMENT_KINDS),
      selectedKeys: new Set(),
      preferences: DEFAULT_METRIC_PREFERENCES,
    })
    return entities.find(({ kind }) => kind === BAY_KIND_ID)?.label
  }

  it('speaks the size of the bay at the outer face after its name', () => {
    expect(labelOfBayProxy()).toBe('Bay window 1, 2.46 m wide, 60.0 cm deep')
  })
})
