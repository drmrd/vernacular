import { describe, it, expect } from 'vitest'
import { hitTestWalls, DEFAULT_HIT_TOLERANCE_MM } from './hit-test'
import { linePath, type Point, type WallSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'

const WALL_THICKNESS_MM = 114
const THICK_WALL_MM = 600

function wall(
  id: string,
  [start, end]: [Point, Point],
  thickness = WALL_THICKNESS_MM,
): WallSceneNode {
  const path = linePath(start, end)
  return sceneNode({ id, kind: 'wall', floorId: 'g', path, thickness })
}

/** A wall 1000 mm long along the x axis, moved `y` mm off it. */
const level = (id: string, y: number, thickness?: number): WallSceneNode =>
  wall(
    id,
    [
      { x: 0, y },
      { x: 1000, y },
    ],
    thickness,
  )

describe('hitTestWalls', () => {
  it('returns the id of a wall the point lies on', () => {
    const walls = [level('wall:a', 0)]

    expect(hitTestWalls(walls, { x: 500, y: 0 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:a')
  })

  it('returns null when the point is beyond the tolerance', () => {
    const walls = [level('wall:a', 0)]

    expect(hitTestWalls(walls, { x: 500, y: 5000 }, DEFAULT_HIT_TOLERANCE_MM)).toBeNull()
  })

  it('returns the nearest wall when several are in range', () => {
    const walls = [level('wall:far', 100), level('wall:near', 0)]

    expect(hitTestWalls(walls, { x: 500, y: 10 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:near')
  })

  it('clamps the projection to the segment endpoints', () => {
    const walls = [level('wall:a', 0)]

    // A point well past the segment end, but near the endpoint, is within tolerance;
    // a point past the end and far away is not.
    expect(hitTestWalls(walls, { x: 1050, y: 0 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:a')
    expect(hitTestWalls(walls, { x: 5000, y: 0 }, DEFAULT_HIT_TOLERANCE_MM)).toBeNull()
  })

  it('hits a thick wall anywhere between its faces and not past them', () => {
    const walls = [level('wall:a', 0, THICK_WALL_MM)]

    expect(hitTestWalls(walls, { x: 500, y: 290 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:a')
    expect(hitTestWalls(walls, { x: 500, y: 310 }, DEFAULT_HIT_TOLERANCE_MM)).toBeNull()
  })

  it('takes the later of two walls whose bodies both hold the point', () => {
    const walls = [level('wall:a', 0, THICK_WALL_MM), level('wall:b', 200, THICK_WALL_MM)]

    expect(hitTestWalls(walls, { x: 500, y: 20 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:b')
  })

  it('takes a wall whose body holds the point over one with a nearer centerline', () => {
    const walls = [level('wall:thick', 0, THICK_WALL_MM), level('wall:thin', 250)]

    expect(hitTestWalls(walls, { x: 500, y: 170 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:thick')
  })

  const long = wall('wall:long', [
    { x: -3000, y: 0 },
    { x: 4000, y: 0 },
  ])
  const short = wall('wall:short', [
    { x: 0, y: 100 },
    { x: 1000, y: 100 },
  ])

  it.each([
    { order: 'before', walls: [short, long] },
    { order: 'after', walls: [long, short] },
  ])(
    'ranks the distance to a wall before the reach past its ends, nearer wall drawn $order',
    ({ walls }) => {
      expect(hitTestWalls(walls, { x: 500, y: 90 }, DEFAULT_HIT_TOLERANCE_MM)).toBe('wall:short')
    },
  )
})

describe('hitTestWalls on a thick wall with a small tolerance', () => {
  const thick = level('wall:a', 0, THICK_WALL_MM)

  it('returns the wall between its faces and up to half a thickness past its ends', () => {
    expect(hitTestWalls([thick], { x: 500, y: 290 }, 3)).toBe('wall:a')
    expect(hitTestWalls([thick], { x: 1290, y: 0 }, 3)).toBe('wall:a')
  })

  it('returns null beyond the faces and the ends', () => {
    expect(hitTestWalls([thick], { x: 500, y: 310 }, 3)).toBeNull()
    expect(hitTestWalls([thick], { x: 1310, y: 0 }, 3)).toBeNull()
  })
})
