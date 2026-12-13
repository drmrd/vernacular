import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'

import type { DimensionSceneNode, Point, SceneGraph } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

import {
  ON_THE_UNDERLAY,
  porch,
  pressAmong,
  pressAt,
  pressOnWall,
  roof,
  SOUTH_EAVE_MIDPOINT,
  stack,
  stair,
  underlay,
  wall,
} from './selection-move-test-support'

afterEach(cleanup)

describe('useSelectionMove', () => {
  it('starts a move when a press lands on a selected element', () => {
    const press = pressOnWall(new Set(['wall:a']))

    expect(press.consumed).toBe(true)
    expect(press.ghost).toHaveLength(1)
  })

  it('leaves a press on an element that is not selected to the click selection', () => {
    const press = pressOnWall(new Set())

    expect(press.consumed).toBe(false)
    expect(press.ghost).toEqual([])
  })

  it('leaves a press on a selected roof to the click selection, since a roof cannot be moved', () => {
    const graph = sceneGraph({ elements: { roof: [roof] } })

    const press = pressAt(SOUTH_EAVE_MIDPOINT, graph, new Set([roof.id]))

    expect(press.consumed).toBe(false)
    expect(press.ghost).toEqual([])
  })

  it('leaves a press on a selected underlay to the underlay move, even beside a selected wall', () => {
    const graph = sceneGraph({ walls: [wall], underlays: [underlay] })

    const press = pressAt(ON_THE_UNDERLAY, graph, new Set([wall.id, underlay.id]))

    expect(press.consumed).toBe(false)
    expect(press.ghost).toEqual([])
  })

  it.each<{ name: string; graph: SceneGraph; at: Point; key: string }>([
    {
      name: 'stack',
      graph: sceneGraph({ elements: { chimney: [stack] } }),
      at: { x: 2000, y: 2000 },
      key: 'chimney:stack',
    },
    {
      name: 'stair',
      graph: sceneGraph({ stairs: [stair] }),
      at: { x: 1500, y: 1500 },
      key: 'stair:s',
    },
    {
      name: 'porch',
      graph: sceneGraph({ elements: { porch: [porch] } }),
      at: { x: 3000, y: 1200 },
      key: `porch:${porch.element.id}`,
    },
  ])(
    'leaves a press on a selected $name to the click selection, since it cannot be moved',
    ({ graph, at, key }) => {
      const press = pressAt(at, graph, new Set([key]))

      expect(press.consumed).toBe(false)
      expect(press.ghost).toEqual([])
    },
  )

  describe('with nodes the plan does not draw', () => {
    const ROOF_HIDDEN: ReadonlySet<string> = new Set([roof.id])
    const roofAndWall = new Set([roof.id, wall.id])

    const dimension = sceneNode<DimensionSceneNode>({
      id: 'dimension:d1',
      kind: 'dimension',
      floorId: 'g',
      start: { x: 0, y: 500 },
      end: { x: 4000, y: 500 },
      offset: 0,
      length: 4000,
    })
    const ON_THE_DIMENSION = { x: 2000, y: 500 }

    it('starts a move from a press on a selected roof while its lines are drawn and a wall is selected with it', () => {
      const graph = sceneGraph({ walls: [wall], elements: { roof: [roof] } })

      const press = pressAt(SOUTH_EAVE_MIDPOINT, graph, roofAndWall)

      expect(press.consumed).toBe(true)
      expect(press.ghost).toHaveLength(1)
    })

    it('leaves a press on the eave of a selected roof whose lines are hidden to the click selection', () => {
      const graph = sceneGraph({ walls: [wall], elements: { roof: [roof] } })

      const press = pressAmong(SOUTH_EAVE_MIDPOINT, {
        graph,
        selectedIds: roofAndWall,
        hiddenNodeIds: ROOF_HIDDEN,
      })

      expect(press.consumed).toBe(false)
      expect(press.ghost).toEqual([])
    })

    it('leaves a press on a selected dimension that is hidden to the click selection', () => {
      const graph = sceneGraph({ walls: [wall], dimensions: [dimension] })

      const press = pressAmong(ON_THE_DIMENSION, {
        graph,
        selectedIds: new Set([wall.id, dimension.id]),
        hiddenNodeIds: new Set([dimension.id]),
      })

      expect(press.consumed).toBe(false)
      expect(press.ghost).toEqual([])
    })

    it('starts a move from a press on a selected dimension while the dimensions are drawn', () => {
      const graph = sceneGraph({ walls: [wall], dimensions: [dimension] })

      const press = pressAt(ON_THE_DIMENSION, graph, new Set([wall.id, dimension.id]))

      expect(press.consumed).toBe(true)
    })
  })
})
