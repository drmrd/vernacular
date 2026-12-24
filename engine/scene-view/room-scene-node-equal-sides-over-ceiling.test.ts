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

function stretch(fromY: number, toY: number): PlanEdge {
  return { from: { x: 3000, y: fromY }, to: { x: 3000, y: toY } }
}

function roomOverCeiling(...sidesOverCeiling: PlanEdge[]) {
  return { ...roomNode(), sidesOverCeiling }
}

describe('roomSceneNodeEqual on the sides that lie over a ceiling', () => {
  it('treats equal stretches held in distinct instances as equal', () => {
    expect(
      roomSceneNodeEqual(roomOverCeiling(stretch(0, 3000)), roomOverCeiling(stretch(0, 3000))),
    ).toBe(true)
  })

  it.each([
    ['a stretch that starts elsewhere', [stretch(500, 3000)]],
    ['a stretch that ends elsewhere', [stretch(0, 2000)]],
    ['one more stretch', [stretch(0, 3000), stretch(0, 3000)]],
  ])('treats %s as unequal', (_change, changed) => {
    expect(roomSceneNodeEqual(roomOverCeiling(stretch(0, 3000)), roomOverCeiling(...changed))).toBe(
      false,
    )
  })

  it('treats stretches against none as unequal in both orders', () => {
    const over = roomOverCeiling(stretch(0, 3000))
    const clear = roomNode()

    expect(roomSceneNodeEqual(over, clear)).toBe(false)
    expect(roomSceneNodeEqual(clear, over)).toBe(false)
  })
})
