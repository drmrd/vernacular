import { describe, expect, it } from 'vitest'
import type { RoomSceneNode } from '../../core'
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

function stretch(fromY: number, toY: number) {
  return { from: { x: 3000, y: fromY }, to: { x: 3000, y: toY } }
}

function roomSharing(...sharedSides: ReturnType<typeof stretch>[]) {
  return { ...roomNode(), sharedSides }
}

describe('roomSceneNodeEqual on the sides that a room shares', () => {
  it('treats equal stretches held in distinct instances as equal', () => {
    expect(roomSceneNodeEqual(roomSharing(stretch(0, 3000)), roomSharing(stretch(0, 3000)))).toBe(
      true,
    )
  })

  it.each([
    ['a stretch that starts elsewhere', [stretch(500, 3000)]],
    ['a stretch that ends elsewhere', [stretch(0, 2000)]],
    ['one more stretch', [stretch(0, 3000), stretch(0, 3000)]],
  ])('treats %s as unequal', (_change, changed) => {
    expect(roomSceneNodeEqual(roomSharing(stretch(0, 3000)), roomSharing(...changed))).toBe(false)
  })

  it('treats shared sides against none as unequal in both orders', () => {
    const shared = roomSharing(stretch(0, 3000))
    const alone = roomNode()

    expect(roomSceneNodeEqual(shared, alone)).toBe(false)
    expect(roomSceneNodeEqual(alone, shared)).toBe(false)
  })
})
