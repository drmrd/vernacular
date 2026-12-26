import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  linePath,
  type DimensionSceneNode,
  type FurnitureSceneNode,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import { around, sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { CATCH_DISTANCE_PX, catchDistanceMm } from './catch-distance'
import { planClickTarget } from './plan-click-target'

const CLOSE_CATCH_MM = 3

const thickWall = wall(600)
const masonryWall: WallSceneNode = { ...wall(114), constructionProfile: 'solid-masonry-brick' }
const slantedWall: WallSceneNode = {
  ...thickWall,
  path: linePath({ x: 0, y: 0 }, { x: 3000, y: 3000 }),
}

function wall(thickness: number): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:a',
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: 0 }, { x: 4000, y: 0 }),
    thickness,
  })
}

function targetIn(graph: SceneGraph, world: Point, catchMm: number) {
  const selectables = { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set<string>() }
  return planClickTarget(selectables, world, catchMm)
}

describe('catchDistanceMm', () => {
  it('is 12 pixels on the screen', () => {
    expect(CATCH_DISTANCE_PX).toBe(12)
  })

  it.each([
    { scale: 0.08, millimeters: 150 },
    { scale: 0.02, millimeters: 600 },
    { scale: 4, millimeters: 3 },
  ])('is $millimeters mm at a scale of $scale', ({ scale, millimeters }) => {
    expect(catchDistanceMm({ scale })).toBeCloseTo(millimeters, 6)
  })
})

describe('a click beside the body of a wall', () => {
  it.each([
    { where: 'inside one face', at: { x: 2000, y: 290 } },
    { where: 'inside the other face', at: { x: 2000, y: -290 } },
    { where: 'just past the far end', at: { x: 4290, y: 0 } },
    { where: 'just past the near end', at: { x: -290, y: 0 } },
  ])('selects a 600 wall $where', ({ at }) => {
    const graph = sceneGraph({ walls: [thickWall] })

    expect(targetIn(graph, at, CLOSE_CATCH_MM)).toEqual({ kind: 'wall', id: 'a' })
  })

  it.each([
    { where: 'beyond one face', at: { x: 2000, y: 310 } },
    { where: 'beyond the other face', at: { x: 2000, y: -310 } },
    { where: 'beyond the far end', at: { x: 4310, y: 0 } },
    { where: 'beyond the near end', at: { x: -310, y: 0 } },
  ])('misses a 600 wall $where', ({ at }) => {
    const graph = sceneGraph({ walls: [thickWall] })

    expect(targetIn(graph, at, CLOSE_CATCH_MM)).toBeNull()
  })

  // This corner of the body is farther from the centerline's box than half the thickness.
  it('holds the corner past the end of a slanted wall', () => {
    const graph = sceneGraph({ walls: [slantedWall] })

    expect(targetIn(graph, { x: 3000, y: 3410 }, CLOSE_CATCH_MM)).toEqual({ kind: 'wall', id: 'a' })
    expect(targetIn(graph, { x: 3000, y: 3440 }, CLOSE_CATCH_MM)).toBeNull()
  })

  it('goes by the effective thickness of a masonry wall', () => {
    const graph = sceneGraph({ walls: [masonryWall] })

    expect(targetIn(graph, { x: 2000, y: 110 }, CLOSE_CATCH_MM)).toEqual({ kind: 'wall', id: 'a' })
    expect(targetIn(graph, { x: 2000, y: 120 }, CLOSE_CATCH_MM)).toBeNull()
  })
})

describe('a click near a dimension line', () => {
  const dimension = sceneNode<DimensionSceneNode>({
    id: 'dimension:d1',
    kind: 'dimension',
    floorId: 'g',
    start: { x: 0, y: 0 },
    end: { x: 4000, y: 0 },
    offset: 0,
    length: 4000,
  })

  it.each([
    { scale: 0.02, within: 500, beyond: 700 },
    { scale: 1, within: 10, beyond: 14 },
  ])('catches within 12 pixels at a scale of $scale', ({ scale, within, beyond }) => {
    const graph = sceneGraph({ dimensions: [dimension] })
    const clickAt = (y: number) => targetIn(graph, { x: 2000, y }, catchDistanceMm({ scale }))

    expect(clickAt(within)).toEqual({ kind: 'dimension', id: 'd1' })
    expect(clickAt(beyond)).toBeNull()
  })
})

describe('the order of kinds within a wide catch distance', () => {
  const farCatchMm = 600
  const beside: Point = { x: 1000, y: 500 }

  it('lets a chair win over a wall', () => {
    const { min, max } = around(beside, 100)
    const chair = sceneNode<FurnitureSceneNode>({
      id: 'furniture:f1',
      kind: 'furniture',
      floorId: 'g',
      footprintCorners: [min, { x: max.x, y: min.y }, max, { x: min.x, y: max.y }],
      elevationZ: 0,
      height: 700,
      assetRef: { scope: 'user', contentHash: 'h' },
    })
    const graph = sceneGraph({ walls: [wall(114)], furniture: [chair] })

    expect(targetIn(graph, beside, farCatchMm)).toEqual({ kind: 'furniture', id: 'f1' })
  })

  it('lets a wall win over a room', () => {
    const polygon = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 4000 },
      { x: 0, y: 4000 },
    ]
    const room = sceneNode<RoomSceneNode>({
      id: 'room:r',
      kind: 'room',
      floorId: 'g',
      polygon,
      area: 0,
      clearPolygon: polygon,
    })
    const graph = sceneGraph({ walls: [wall(114)], rooms: [room] })

    expect(targetIn(graph, beside, farCatchMm)).toEqual({ kind: 'wall', id: 'a' })
  })
})
