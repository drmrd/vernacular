import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { FURNITURE_HIT_PRIORITY, furnitureHit } from './furniture-hit'
import type { FurnitureSceneNode } from './scene-graph'
import { around, sceneNode } from './scene-node-test-support'

const TOLERANCE = 50
const CENTER: Point = { x: 3000, y: 2000 }

/**
 * A piece 1000 mm long and 400 mm deep, turned to the 3-4-5 direction (0.6, 0.8) about
 * (3000, 2000). The box around its corners runs from (2540, 1480) to (3460, 2520).
 */
const piece = sceneNode<FurnitureSceneNode>({
  id: 'furniture:f',
  kind: 'furniture',
  floorId: 'g',
  footprintCorners: [
    { x: 2860, y: 1480 },
    { x: 3460, y: 2280 },
    { x: 3140, y: 2520 },
    { x: 2540, y: 1720 },
  ],
  elevationZ: 0,
  height: 750,
  assetRef: { scope: 'project', contentHash: 'test' },
})

// The point `distanceAlong` along the piece's length and `distanceAcross` across it, from CENTER.
function besidePiece(distanceAlong: number, distanceAcross: number): Point {
  return {
    x: CENTER.x + 0.6 * distanceAlong - 0.8 * distanceAcross,
    y: CENTER.y + 0.8 * distanceAlong + 0.6 * distanceAcross,
  }
}

describe('furnitureHit', () => {
  it('bounds a piece with the box around its footprint corners', () => {
    expect(furnitureHit.bounds(piece)).toEqual({
      min: { x: 2540, y: 1480 },
      max: { x: 3460, y: 2520 },
    })
  })

  it('hits at distance 0 inside a turned piece', () => {
    expect(furnitureHit.hitTest(piece, CENTER, TOLERANCE)).toBe(0)
    expect(furnitureHit.hitTest(piece, besidePiece(450, 150), TOLERANCE)).toBe(0)
    expect(furnitureHit.hitTest(piece, besidePiece(-450, -150), TOLERANCE)).toBe(0)
  })

  it('misses just outside an edge, however large the tolerance', () => {
    expect(furnitureHit.hitTest(piece, besidePiece(0, 230), TOLERANCE)).toBeNull()
    expect(furnitureHit.hitTest(piece, besidePiece(0, -230), 5000)).toBeNull()
  })

  it('misses just past either end of the piece, however large the tolerance', () => {
    expect(furnitureHit.hitTest(piece, besidePiece(530, 0), TOLERANCE)).toBeNull()
    expect(furnitureHit.hitTest(piece, besidePiece(-530, 0), 5000)).toBeNull()
  })

  it('misses in the corner of the bounding box outside the turned piece', () => {
    const insideBoxOutsidePiece = { x: 2570, y: 1510 }

    expect(furnitureHit.hitTest(piece, insideBoxOutsidePiece, TOLERANCE)).toBeNull()
    expect(furnitureHit.hitTest(piece, insideBoxOutsidePiece, 5000)).toBeNull()
  })

  it('crosses a rectangle over one corner of the piece', () => {
    expect(furnitureHit.crossesRect(piece, around({ x: 2860, y: 1480 }, 40))).toBe(true)
  })

  it('crosses a rectangle inside the piece', () => {
    expect(furnitureHit.crossesRect(piece, around(CENTER, 50))).toBe(true)
  })

  it('crosses a rectangle around the piece', () => {
    expect(furnitureHit.crossesRect(piece, around(CENTER, 2000))).toBe(true)
  })

  it('does not cross a rectangle that overlaps only the bounding box', () => {
    const cornerOfBox = { min: { x: 2540, y: 1480 }, max: { x: 2600, y: 1530 } }

    expect(furnitureHit.crossesRect(piece, cornerOfBox)).toBe(false)
  })

  it('has the furniture hit priority', () => {
    expect(furnitureHit.hitPriority).toBe(FURNITURE_HIT_PRIORITY)
  })
})
