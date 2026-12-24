import { describe, expect, it } from 'vitest'
import type { PlanEdge, RoomSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { roomSceneNodeEqual } from './room-scene-node-equal'

function square(): RoomSceneNode['polygon'] {
  return [
    { x: 0, y: 0 },
    { x: 3000, y: 0 },
    { x: 3000, y: 3000 },
    { x: 0, y: 3000 },
  ]
}

function roomNode(): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id: 'room:r',
    kind: 'room',
    floorId: 'f',
    polygon: square(),
    clearPolygon: square(),
    area: 9_000_000,
  })
}

type OutlineWallFace = PlanEdge & { wallId: string; side: 'left' | 'right' }

function face(changes: Partial<OutlineWallFace> = {}): OutlineWallFace {
  return {
    from: { x: 3000, y: 0 },
    to: { x: 3000, y: 3000 },
    wallId: 'east',
    side: 'right',
    ...changes,
  }
}

function roomWithFaces(...outerWallFaces: OutlineWallFace[]) {
  return { ...roomNode(), outerWallFaces }
}

describe('roomSceneNodeEqual on the wall faces behind the outer outline', () => {
  it('treats equal faces held in distinct instances as equal', () => {
    expect(roomSceneNodeEqual(roomWithFaces(face()), roomWithFaces(face()))).toBe(true)
  })

  it.each([
    ['another wall', [face({ wallId: 'redrawn' })]],
    ['the other face of the wall', [face({ side: 'left' })]],
    ['a stretch that starts elsewhere', [face({ from: { x: 3000, y: 500 } })]],
    ['a stretch that ends elsewhere', [face({ to: { x: 3000, y: 2000 } })]],
    ['one more face', [face(), face()]],
  ])('treats %s as unequal', (_change, changed) => {
    expect(roomSceneNodeEqual(roomWithFaces(face()), roomWithFaces(...changed))).toBe(false)
  })

  it('treats faces against none as unequal in both orders', () => {
    const faced = roomWithFaces(face())
    const bare = roomNode()

    expect(roomSceneNodeEqual(faced, bare)).toBe(false)
    expect(roomSceneNodeEqual(bare, faced)).toBe(false)
  })
})
