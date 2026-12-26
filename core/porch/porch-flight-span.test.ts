import { describe, expect, it } from 'vitest'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import type { PorchEdge } from '../model/porch'
import { openEdgeThrough } from './porch-flight-span'

/** A porch 4000 by 2000 in front of the wall along y = 2000. */
const OUTLINE: PorchEdge[] = [
  { id: 'front', start: { x: 0, y: 0 }, kind: 'open' },
  { id: 'east-end', start: { x: 4000, y: 0 }, kind: 'open' },
  { id: 'wall', start: { x: 4000, y: 2000 }, kind: 'attached' },
  { id: 'west-end', start: { x: 0, y: 2000 }, kind: 'open' },
]

describe('openEdgeThrough', () => {
  it('gives the open edge that lies exactly the joining distance from the point', () => {
    const edge = openEdgeThrough(OUTLINE, { x: 2000, y: -JOIN_DISTANCE_MM })

    expect(edge?.id).toBe('front')
  })
})
