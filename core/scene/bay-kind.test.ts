import { describe, expect, it } from 'vitest'
import { southBay } from '../bay/bay-house-test-support'
import { BAY_HIT_PRIORITY, bayKind } from './bay-kind'
import { bayNodesOfHouse } from './bay-scene-node-test-support'
import { OPENING_HIT_PRIORITY } from './opening-hit'
import { WALL_HIT_PRIORITY } from './wall-hit'

const [node] = bayNodesOfHouse(southBay({ headHeight: 2200 }))

describe('the bay as an element kind', () => {
  it('is named by its number among the bays', () => {
    expect(node).toBeDefined()
    expect(bayKind.label(node!, 0, { siblings: [node!] })).toBe('Bay window 1')
  })

  it('draws nothing on a floor that is not the floor of the bay', () => {
    expect(bayKind.planPrimitives(node!, { floorId: 'upper' })).toEqual([])
  })

  it('draws its head lines on its own floor', () => {
    expect(bayKind.planPrimitives(node!, { floorId: node!.floorId })).toHaveLength(2)
  })

  it('is hit before its host wall and after an opening', () => {
    expect(BAY_HIT_PRIORITY).toBeGreaterThan(WALL_HIT_PRIORITY)
    expect(BAY_HIT_PRIORITY).toBeLessThan(OPENING_HIT_PRIORITY)
  })
})
