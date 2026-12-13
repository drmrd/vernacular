import { describe, expect, it } from 'vitest'
import { elementsCrossingRect, elementsInRect } from './marquee'
import type { PlanBounds } from '../../core'
import {
  BUILTIN_ELEMENT_KINDS,
  createFloor,
  elementKey,
  linePath,
  porchSceneNode,
  roofSceneNode,
  type ChimneySceneNode,
  type FurnitureSceneNode,
  type SceneGraph,
  type StairSceneNode,
  type WallSceneNode,
} from '../../core'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { around, sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

const WALL_THICKNESS_MM = 114

function wall(
  id: string,
  start: { x: number; y: number },
  end: { x: number; y: number },
): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id,
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: WALL_THICKNESS_MM,
  })
}

function windowKeys(graph: SceneGraph, window: PlanBounds): string[] {
  return elementsInRect(
    { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set() },
    window,
  ).map(elementKey)
}

function crossingKeys(graph: SceneGraph, window: PlanBounds): string[] {
  return elementsCrossingRect(
    { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set() },
    window,
  ).map(elementKey)
}

const HOST_FLOOR = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })

const stair = sceneNode<StairSceneNode>({
  id: 'stair:s',
  kind: 'stair',
  floorId: 'g',
  wellFloorId: 'upper',
  runType: 'straight',
  position: { x: 1000, y: 0 },
  width: 1000,
  length: 3000,
  rotation: 0,
})

const furniture = sceneNode<FurnitureSceneNode>({
  id: 'furniture:f',
  kind: 'furniture',
  floorId: 'g',
  footprintCorners: [
    { x: 1200, y: -300 },
    { x: 1800, y: -300 },
    { x: 1800, y: 300 },
    { x: 1200, y: 300 },
  ],
  elevationZ: 0,
  height: 700,
  assetRef: { scope: 'user', contentHash: 'h' },
})

function stackOn(floorId: string): ChimneySceneNode {
  return {
    id: `chimney:stack:${floorId}`,
    kind: 'chimney',
    element: { kind: 'chimney', id: 'stack' },
    chimneyId: 'stack',
    floorId,
    corners: [
      { x: 1900, y: 1900 },
      { x: 2100, y: 1900 },
      { x: 2100, y: 2100 },
      { x: 1900, y: 2100 },
    ],
    bottom: 0,
    top: 6000,
    surface: { kind: 'chimney', chimneyId: 'stack' },
    roofOver: false,
  }
}

const porch = porchSceneNode(samplePorch(), {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
})

// A 10 m by 6 m hip roof; the middle of its ridge is (5000, 3000).
const roof = roofSceneNode(sampleRoof(HIP_KINDS), HOST_FLOOR)

const HUGE = 20000

describe('a window marquee over the element kinds', () => {
  it('takes the elements whose bounds lie inside and leaves one that sticks out', () => {
    const graph = sceneGraph({ stairs: [stair], furniture: [furniture] })
    const aroundTheFurniture: PlanBounds = { min: { x: 1100, y: -400 }, max: { x: 1900, y: 400 } }

    expect(windowKeys(graph, aroundTheFurniture)).toEqual(['furniture:f'])
  })

  it('takes a stair, a furniture piece, a stack, a porch, and a roof that lie inside', () => {
    const graph = sceneGraph({
      stairs: [stair],
      furniture: [furniture],
      elements: { chimney: [stackOn('g')], porch: [porch], roof: [roof] },
    })

    expect(new Set(windowKeys(graph, around({ x: 0, y: 0 }, HUGE)))).toEqual(
      new Set(['stair:s', 'furniture:f', 'chimney:stack', `porch:${porch.element.id}`, roof.id]),
    )
  })

  it('takes a stack that stands on two floors once', () => {
    const graph = sceneGraph({ elements: { chimney: [stackOn('g'), stackOn('u')] } })

    expect(windowKeys(graph, around({ x: 2000, y: 2000 }, 500))).toEqual(['chimney:stack'])
  })
})

describe('a crossing marquee over the element kinds', () => {
  it('leaves a diagonal wall whose bounding box alone overlaps the rectangle', () => {
    const diagonal = wall('wall:diagonal', { x: 0, y: 2000 }, { x: 2000, y: 0 })
    const clear: PlanBounds = { min: { x: 1200, y: 1200 }, max: { x: 1800, y: 1800 } }

    expect(crossingKeys(sceneGraph({ walls: [diagonal] }), clear)).toEqual([])
  })

  it('takes a diagonal wall whose line the rectangle touches', () => {
    const diagonal = wall('wall:diagonal', { x: 0, y: 2000 }, { x: 2000, y: 0 })
    const touching: PlanBounds = { min: { x: 900, y: 900 }, max: { x: 1100, y: 1100 } }

    expect(crossingKeys(sceneGraph({ walls: [diagonal] }), touching)).toEqual(['wall:diagonal'])
  })

  it.each<{ name: string; graph: SceneGraph; crossing: PlanBounds; key: string }>([
    {
      name: 'stair',
      graph: sceneGraph({ stairs: [stair] }),
      crossing: around({ x: 1500, y: 1500 }, 20),
      key: 'stair:s',
    },
    {
      name: 'furniture piece',
      graph: sceneGraph({ furniture: [furniture] }),
      crossing: around({ x: 1500, y: 0 }, 20),
      key: 'furniture:f',
    },
    {
      name: 'stack',
      graph: sceneGraph({ elements: { chimney: [stackOn('g')] } }),
      crossing: around({ x: 2000, y: 2000 }, 20),
      key: 'chimney:stack',
    },
    {
      name: 'porch',
      graph: sceneGraph({ elements: { porch: [porch] } }),
      crossing: around({ x: 3000, y: 1200 }, 20),
      key: `porch:${porch.element.id}`,
    },
    {
      name: 'roof along its ridge',
      graph: sceneGraph({ elements: { roof: [roof] } }),
      crossing: around({ x: 5000, y: 3000 }, 100),
      key: roof.id,
    },
  ])('takes a $name it crosses', ({ graph, crossing, key }) => {
    expect(crossingKeys(graph, crossing)).toEqual([key])
  })
})
