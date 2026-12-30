import { describe, expect, it } from 'vitest'
import type { WallCover } from '../roof/wall-cover'
import { WINDOW } from './opening-stone-boxes-test-support'
import { roofOverStones } from './roof-over-stones'
import type { WallSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

/** Level roofing over the thickness of the south wall, from one plan x to another. */
function levelRoofing(west: number, east: number, height: number): WallCover[number] {
  return [
    { x: west, y: -100, height },
    { x: east, y: -100, height },
    { x: east, y: 100, height },
    { x: west, y: 100, height },
  ]
}

/** The wall of the sample window under the pieces of one roof. */
function wallUnder(cover: WallCover): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:south',
    kind: 'wall',
    floorId: 'floor-1',
    path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } },
    thickness: 100,
    height: 2438,
    topCut: cover,
    roofBelowTop: [cover],
  })
}

describe('the roofs over a stone', () => {
  it('count a part of the roofing that is 5 mm above the lowest as about that low', () => {
    // The window is centered at x 3000, so the higher part starts at the center of the stone.
    const wall = wallUnder([levelRoofing(2000, 3000, 2300), levelRoofing(3000, 4000, 2305)])
    const lintel = { along: { min: -600, max: 600 }, across: { min: -70, max: -50 } }

    const over = roofOverStones(WINDOW, wall)!(lintel)

    const stretches = over.lowestAlong.map(({ min, max }) => `${min} to ${max}`)
    expect(over.lowestMm).toBe(2300)
    expect(new Set(stretches)).toEqual(new Set(['-600 to 0', '0 to 600']))
  })
})
