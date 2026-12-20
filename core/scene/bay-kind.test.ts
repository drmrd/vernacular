import { describe, expect, it } from 'vitest'
import type { ElementSceneNode } from '../elements/element-scene-node'
import { BAY_HIT_PRIORITY, BAY_KIND_ID, bayKind } from './bay-kind'
import { OPENING_HIT_PRIORITY } from './opening-hit'
import { WALL_HIT_PRIORITY } from './wall-hit'

const HIT_TOLERANCE_MM = 50

const node: ElementSceneNode = {
  id: 'bay:b1',
  kind: BAY_KIND_ID,
  element: { kind: BAY_KIND_ID, id: 'b1' },
  floorId: 'ground',
}

describe('the bay as an element kind', () => {
  it('is named by its number among the bays', () => {
    expect(bayKind.label(node, 0, { siblings: [node] })).toBe('Bay window 1')
  })

  it('draws nothing and is under no point of the plan while it has no node', () => {
    expect(bayKind.planPrimitives(node, { floorId: node.floorId })).toEqual([])
    expect(bayKind.hitTest(node, { x: 0, y: 0 }, HIT_TOLERANCE_MM)).toBeNull()
  })

  it('is hit before its host wall and after an opening', () => {
    expect(BAY_HIT_PRIORITY).toBeGreaterThan(WALL_HIT_PRIORITY)
    expect(BAY_HIT_PRIORITY).toBeLessThan(OPENING_HIT_PRIORITY)
  })
})
