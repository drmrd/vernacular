import { describe, expect, it } from 'vitest'
import { linePath, type Point, type WallSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { moveSnapPoint, type MoveSnapScene } from './selection-move-rules'
import { DEFAULT_SNAP_PREFERENCES, setSnapEnabled } from './snap-preferences'

const NEAR_A_WALL_END: Point = { x: 5037, y: 1045 }
const WALL_END: Point = { x: 5030, y: 1040 }

function wallNode(): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:a',
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 1000, y: 1040 }, WALL_END),
    thickness: 114,
  })
}

function sceneOf(overrides: Partial<MoveSnapScene> = {}): MoveSnapScene {
  return {
    walls: [wallNode()],
    selectedIds: new Set<string>(),
    viewport: { scale: 1 },
    preferences: DEFAULT_SNAP_PREFERENCES,
    ...overrides,
  }
}

describe('the snap of a moved point', () => {
  it('snaps an off-grid point near the end of a wall that is not selected onto that end', () => {
    expect(moveSnapPoint(sceneOf(), NEAR_A_WALL_END)).toEqual(WALL_END)
  })

  it('does not snap to the end of a wall that is itself selected', () => {
    const scene = sceneOf({ selectedIds: new Set(['wall:a']) })

    expect(moveSnapPoint(scene, NEAR_A_WALL_END)).toEqual({ x: 5000, y: 1000 })
  })

  it('returns the point unchanged when snapping is off', () => {
    const scene = sceneOf({ preferences: setSnapEnabled(DEFAULT_SNAP_PREFERENCES, false) })

    expect(moveSnapPoint(scene, NEAR_A_WALL_END)).toEqual(NEAR_A_WALL_END)
  })
})
