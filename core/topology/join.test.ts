import { describe, expect, it } from 'vitest'
import { linePath } from '../geometry/wall-path'
import type { Point } from '../model/types'
import { joinPointerPoint } from './join'
import { deriveWallNetwork } from './wall-network'

const THICKNESS_MM = 100

function wall(id: string, start: Point, end: Point) {
  return { id, path: linePath(start, end), thickness: THICKNESS_MM }
}

describe('joining a pointer point to a junction', () => {
  it('joins the nearest of two junctions within the join distance', () => {
    // The farther junction comes first in the floor's wall list.
    const farther: Point = { x: 1000.6, y: 0 }
    const nearer: Point = { x: 1000.3, y: 0 }
    const network = deriveWallNetwork([
      wall('farther', farther, { x: 1000.6, y: 2000 }),
      wall('nearer', nearer, { x: 1000.3, y: -2000 }),
    ])

    expect(joinPointerPoint({ x: 1000, y: 0 }, network)).toEqual(nearer)
  })
})
