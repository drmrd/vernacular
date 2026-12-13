import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { OPENING_HIT_PRIORITY, openingHit } from './opening-hit'
import type { OpeningSceneNode } from './scene-graph'
import { around, sceneNode } from './scene-node-test-support'

const TOLERANCE = 50

/**
 * A door 1000 mm wide in a 200 mm wall that runs along the 3-4-5 direction (0.6, 0.8) through
 * (2000, 1000). Its footprint has corners (1780, 540), (2380, 1340), (2220, 1460), (1620, 660),
 * so the box around it runs from (1620, 540) to (2380, 1460).
 */
const door = sceneNode<OpeningSceneNode>({
  id: 'opening:o',
  kind: 'opening',
  floorId: 'g',
  type: 'single-swing-door',
  center: { x: 2000, y: 1000 },
  along: { x: 0.6, y: 0.8 },
  normal: { x: -0.8, y: 0.6 },
  width: 1000,
  height: 2032,
  sillHeight: 0,
  hostThickness: 200,
  orientation: { hinge: 'start', facing: 'positive' },
})

// The point `distanceAlong` along the wall and `distanceAcross` across it, from the door's center.
function besideDoor(distanceAlong: number, distanceAcross: number): Point {
  return {
    x: 2000 + 0.6 * distanceAlong - 0.8 * distanceAcross,
    y: 1000 + 0.8 * distanceAlong + 0.6 * distanceAcross,
  }
}

describe('openingHit', () => {
  it('bounds an opening with the box around its footprint in the wall', () => {
    const box = openingHit.bounds(door)

    expect(box.min.x).toBeCloseTo(1620, 6)
    expect(box.min.y).toBeCloseTo(540, 6)
    expect(box.max.x).toBeCloseTo(2380, 6)
    expect(box.max.y).toBeCloseTo(1460, 6)
  })

  it('hits at distance 0 inside the footprint of an opening in a diagonal wall', () => {
    expect(openingHit.hitTest(door, door.center, TOLERANCE)).toBe(0)
    expect(openingHit.hitTest(door, besideDoor(450, 80), TOLERANCE)).toBe(0)
    expect(openingHit.hitTest(door, besideDoor(-450, -80), TOLERANCE)).toBe(0)
  })

  it('misses just outside the wall thickness, however large the tolerance', () => {
    expect(openingHit.hitTest(door, besideDoor(0, 130), TOLERANCE)).toBeNull()
    expect(openingHit.hitTest(door, besideDoor(0, -130), 5000)).toBeNull()
  })

  it('misses just past either end of the footprint, however large the tolerance', () => {
    expect(openingHit.hitTest(door, besideDoor(540, 0), TOLERANCE)).toBeNull()
    expect(openingHit.hitTest(door, besideDoor(-540, 0), 5000)).toBeNull()
  })

  it('misses in the part of the bounding box that lies outside the footprint', () => {
    const insideBoxOutsideDoor = { x: 1650, y: 570 }

    expect(openingHit.hitTest(door, insideBoxOutsideDoor, TOLERANCE)).toBeNull()
    expect(openingHit.hitTest(door, insideBoxOutsideDoor, 5000)).toBeNull()
  })

  it('crosses a rectangle over one corner of the footprint', () => {
    expect(openingHit.crossesRect(door, around({ x: 1780, y: 540 }, 40))).toBe(true)
  })

  it('crosses a rectangle inside the footprint', () => {
    expect(openingHit.crossesRect(door, around(door.center, 50))).toBe(true)
  })

  it('crosses a rectangle around the footprint', () => {
    expect(openingHit.crossesRect(door, around(door.center, 2000))).toBe(true)
  })

  it('does not cross a rectangle that overlaps only the bounding box', () => {
    const cornerOfBox = { min: { x: 1620, y: 540 }, max: { x: 1680, y: 580 } }

    expect(openingHit.crossesRect(door, cornerOfBox)).toBe(false)
  })

  it('has the opening hit priority', () => {
    expect(openingHit.hitPriority).toBe(OPENING_HIT_PRIORITY)
  })
})
