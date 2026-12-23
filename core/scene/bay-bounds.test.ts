import { describe, expect, it } from 'vitest'
import { SAMPLE_BAY_CENTER_CORNERS, southBay } from '../bay/bay-house-test-support'
import { bayKind } from './bay-kind'
import { bayNodesOfHouse } from './bay-scene-node-test-support'

describe('the bounds of a bay node', () => {
  it('cover every corner of the bay, so that the plan can be framed around it', () => {
    const [node] = bayNodesOfHouse(southBay())

    const bounds = bayKind.bounds(node!)

    for (const corner of SAMPLE_BAY_CENTER_CORNERS) {
      expect(bounds.min.x).toBeLessThanOrEqual(corner.x)
      expect(bounds.min.y).toBeLessThanOrEqual(corner.y)
      expect(bounds.max.x).toBeGreaterThanOrEqual(corner.x)
      expect(bounds.max.y).toBeGreaterThanOrEqual(corner.y)
    }
  })

  it('exist for a bay that is set aside as well, and cover its span on the wall', () => {
    const [node] = bayNodesOfHouse(southBay({ width: 7800 }))

    const bounds = bayKind.bounds(node!)

    expect(bounds.min.x).toBeLessThanOrEqual(100)
    expect(bounds.max.x).toBeGreaterThanOrEqual(7900)
  })
})
