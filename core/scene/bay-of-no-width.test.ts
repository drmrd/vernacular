import { describe, expect, it } from 'vitest'
import { southBay } from '../bay/bay-house-test-support'
import { bayKind } from './bay-kind'
import { bayNodesOfHouse } from './bay-scene-node-test-support'

const TOLERANCE_MM = 50

describe('a stored bay of no width', () => {
  const [node] = bayNodesOfHouse(southBay({ width: 0 }))

  it('has bounds with finite corners, so that the plan can still be framed', () => {
    const { min, max } = bayKind.bounds(node!)

    expect([min.x, min.y, max.x, max.y].every(Number.isFinite)).toBe(true)
  })

  it('is hit at its place on the wall without an error, and not on the floor beside it', () => {
    expect(() => bayKind.hitTest(node!, { x: 4000, y: 0 }, TOLERANCE_MM)).not.toThrow()
    expect(bayKind.hitTest(node!, { x: 6000, y: 0 }, TOLERANCE_MM)).toBeNull()
  })
})
