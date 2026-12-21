import { describe, expect, it } from 'vitest'
import { porchOutlineCarriedOver } from './porch-outline-carried-over'
import {
  BAY_NEAR_WEST_END,
  expectCarried,
  fresh,
  kept,
  RECTANGLE,
} from './porch-outline-carried-over-test-support'

describe('porchOutlineCarriedOver when an arm splits an edge', () => {
  it('gives the part of the split edge after the arm a new id, an open kind, and the old roof edge kind', () => {
    const result = porchOutlineCarriedOver(RECTANGLE, BAY_NEAR_WEST_END)
    const [, , , , afterTheArm] = result

    expect(afterTheArm).toEqual({
      id: 'edge-4',
      start: { x: 1500, y: 0 },
      kind: 'open',
      roofEdge: 'gable',
    })
    expectCarried(result, {
      previous: RECTANGLE,
      corners: BAY_NEAR_WEST_END,
      slots: [
        kept('south'),
        fresh(),
        fresh(),
        fresh(),
        fresh('gable'),
        kept('east'),
        kept('north'),
        kept('west'),
      ],
      freshIds: ['edge-1', 'edge-2', 'edge-3', 'edge-4'],
    })
  })
})
