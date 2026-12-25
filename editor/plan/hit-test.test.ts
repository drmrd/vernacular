import { describe, it, expect } from 'vitest'
import { hitTestWalls, DEFAULT_HIT_TOLERANCE_MM } from './hit-test'
import { linePath, type Point, type WallSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'

const WALL_THICKNESS_MM = 114

function wall(id: string, start: Point, end: Point): WallSceneNode {
  const path = linePath(start, end)
  return sceneNode({ id, kind: 'wall', floorId: 'g', path, thickness: WALL_THICKNESS_MM })
}

describe('hitTestWalls', () => {
  it('returns the id of a wall the point lies on', () => {
    const walls = [wall('wall:a', { x: 0, y: 0 }, { x: 1000, y: 0 })]

    expect(hitTestWalls(walls, { x: 500, y: 0 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:a')
  })

  it('returns null when the point is beyond the tolerance', () => {
    const walls = [wall('wall:a', { x: 0, y: 0 }, { x: 1000, y: 0 })]

    expect(hitTestWalls(walls, { x: 500, y: 5000 }, DEFAULT_HIT_TOLERANCE_MM)).toBeNull()
  })

  it('returns the nearest wall when several are in range', () => {
    const walls = [
      wall('wall:far', { x: 0, y: 100 }, { x: 1000, y: 100 }),
      wall('wall:near', { x: 0, y: 0 }, { x: 1000, y: 0 }),
    ]

    expect(hitTestWalls(walls, { x: 500, y: 10 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:near')
  })

  it('clamps the projection to the segment endpoints', () => {
    const walls = [wall('wall:a', { x: 0, y: 0 }, { x: 1000, y: 0 })]

    // A point well past the segment end, but near the endpoint, is within tolerance;
    // a point past the end and far away is not.
    expect(hitTestWalls(walls, { x: 1050, y: 0 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:a')
    expect(hitTestWalls(walls, { x: 5000, y: 0 }, DEFAULT_HIT_TOLERANCE_MM)).toBeNull()
  })
})

describe('hitTestWalls on a thick wall with a small tolerance', () => {
  const thick: WallSceneNode = {
    ...wall('wall:a', { x: 0, y: 0 }, { x: 1000, y: 0 }),
    thickness: 600,
  }

  it('returns the wall between its faces and up to half a thickness past its ends', () => {
    expect(hitTestWalls([thick], { x: 500, y: 290 }, 3)).toBe('wall:a')
    expect(hitTestWalls([thick], { x: 1290, y: 0 }, 3)).toBe('wall:a')
  })

  it('returns null beyond the faces and the ends', () => {
    expect(hitTestWalls([thick], { x: 500, y: 310 }, 3)).toBeNull()
    expect(hitTestWalls([thick], { x: 1310, y: 0 }, 3)).toBeNull()
  })
})
