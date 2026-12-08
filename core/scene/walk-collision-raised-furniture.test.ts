import { describe, it, expect } from 'vitest'
import type { FurnitureSceneNode } from './scene-graph'
import { furnitureSegmentsForWalk } from './walk-collision'
import { sceneNode } from './scene-node-test-support'

function furnitureAt(elevationZ: number, originX = 0): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id: `furniture:${originX}:${elevationZ}`,
    kind: 'furniture',
    floorId: 'f1',
    footprintCorners: [
      { x: originX, y: 200 },
      { x: originX + 1000, y: 200 },
      { x: originX + 1000, y: 700 },
      { x: originX, y: 700 },
    ],
    elevationZ,
    height: 300,
    assetRef: { scope: 'project', contentHash: 'abc123' },
  })
}

describe('furnitureSegmentsForWalk with raised furniture', () => {
  it('lets the walker pass under a piece whose base is at 2700 mm', () => {
    expect(furnitureSegmentsForWalk([furnitureAt(2700)])).toEqual([])
  })

  it('still blocks the walker with a piece raised to 900 mm', () => {
    expect(furnitureSegmentsForWalk([furnitureAt(900)])).toHaveLength(4)
  })

  it('blocks at one millimeter below the headroom and passes at the headroom', () => {
    expect(furnitureSegmentsForWalk([furnitureAt(1999)])).toHaveLength(4)
    expect(furnitureSegmentsForWalk([furnitureAt(2000)])).toEqual([])
  })

  it('keeps the segments of a floor-standing piece beside a raised one', () => {
    const segments = furnitureSegmentsForWalk([furnitureAt(2700, 3000), furnitureAt(0)])

    expect(segments).toEqual(furnitureSegmentsForWalk([furnitureAt(0)]))
    expect(segments).toHaveLength(4)
  })
})
