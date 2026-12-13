import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'

import { createSelectionStore } from '../../bridge'
import {
  linePath,
  type ChimneySceneNode,
  type SceneGraph,
  type UnderlaySceneNode,
  type WallSceneNode,
} from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { VIEWPORT, buildCanvas, dragMarquee } from './plan-selection-test-support'
import { usePlanSelection } from './use-plan-selection'

afterEach(cleanup)

const WALL_THICKNESS_MM = 114

// A 200 mm square stack centered on the world point (2000, 2000).
const stack: ChimneySceneNode = {
  id: 'chimney:stack:g',
  kind: 'chimney',
  element: { kind: 'chimney', id: 'stack' },
  chimneyId: 'stack',
  floorId: 'g',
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

const wall = sceneNode<WallSceneNode>({
  id: 'wall:a',
  kind: 'wall',
  floorId: 'g',
  path: linePath({ x: 300, y: 300 }, { x: 700, y: 700 }),
  thickness: WALL_THICKNESS_MM,
})

// An image spanning 500 mm toward +x and 400 mm toward -y from its top-left corner (200, 900),
// so it lies wholly inside the marquee from world (0, 0) to (1500, 1500).
const underlay = sceneNode<UnderlaySceneNode>({
  id: 'underlay:u',
  kind: 'underlay',
  floorId: 'g',
  source: { kind: 'raster', image: { scope: 'project', contentHash: 'deadbeef' } },
  width: 50,
  height: 40,
  placement: { offset: { x: 200, y: 900 }, millimetersPerPixel: 10, rotation: 0 },
  opacity: 1,
  visible: true,
})

function selectionAfterMarquee(
  graph: SceneGraph,
  sweep: { from: { x: number; y: number }; to: { x: number; y: number } },
): ReadonlySet<string> {
  const selection = createSelectionStore()
  const plan = renderHook(() =>
    usePlanSelection({
      graph,
      selection,
      tool: 'select',
      viewport: VIEWPORT,
      setViewport: () => {},
      hiddenNodeIds: new Set(),
    }),
  )
  dragMarquee(plan, buildCanvas(), sweep)
  return selection.getSelectedIds()
}

describe('usePlanSelection marquee', () => {
  it('selects a chimney stack inside a marquee under its element key', () => {
    // Screen (1500, 2500) and (2500, 1500) map to world (1500, 1500) and (2500, 2500).
    const taken = selectionAfterMarquee(sceneGraph({ elements: { chimney: [stack] } }), {
      from: { x: 1500, y: 2500 },
      to: { x: 2500, y: 1500 },
    })

    expect(taken).toEqual(new Set(['chimney:stack']))
  })

  it('leaves the underlay out of a marquee that sweeps over it and a wall', () => {
    const taken = selectionAfterMarquee(sceneGraph({ walls: [wall], underlays: [underlay] }), {
      from: { x: 0, y: 4000 },
      to: { x: 1500, y: 2500 },
    })

    expect(taken).toEqual(new Set(['wall:a']))
  })
})
