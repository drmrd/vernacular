import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'

import type { EditorSession } from '../../bridge'
import {
  createFloor,
  DEFAULT_METRIC_PREFERENCES,
  linePath,
  porchSceneNode,
  roofSceneNode,
  type ChimneySceneNode,
  type DimensionSceneNode,
  type Point,
  type SceneGraph,
  type StairSceneNode,
  type UnderlaySceneNode,
  type WallSceneNode,
} from '../../core'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

import { useSelectionMove } from './use-selection-move'
import { worldToScreen, type Viewport } from './viewport'

afterEach(cleanup)

const CANVAS_SIDE_PX = 5000
const PRIMARY_BUTTON = 0
const WALL_THICKNESS_MM = 114

// scale 1 with a y offset of 4000 puts the world point (2000, 2000) at screen point (2000, 2000).
const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 4000 } }
const ON_THE_WALL = { x: 2000, y: 2000 }
// The image spans 1000 mm toward +x and 800 mm toward -y from its top-left corner (500, 2000).
const ON_THE_UNDERLAY = { x: 1000, y: 1500 }
const SOUTH_EAVE_MIDPOINT = { x: 5000, y: -400 }

const wall = sceneNode<WallSceneNode>({
  id: 'wall:a',
  kind: 'wall',
  floorId: 'g',
  path: linePath({ x: 0, y: 2000 }, { x: 4000, y: 2000 }),
  thickness: WALL_THICKNESS_MM,
})

const underlay = sceneNode<UnderlaySceneNode>({
  id: 'underlay:u',
  kind: 'underlay',
  floorId: 'g',
  source: { kind: 'raster', image: { scope: 'project', contentHash: 'deadbeef' } },
  width: 100,
  height: 80,
  placement: { offset: { x: 500, y: 2000 }, millimetersPerPixel: 10, rotation: 0 },
  opacity: 1,
  visible: true,
})

const hostFloor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })
const roof = roofSceneNode(sampleRoof(HIP_KINDS), hostFloor)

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

const porch = porchSceneNode(samplePorch(), {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
})

interface PressScene {
  graph: SceneGraph
  selectedIds: ReadonlySet<string>
  hiddenNodeIds?: ReadonlySet<string>
}

function pressAmong(world: Point, { graph, selectedIds, hiddenNodeIds = new Set() }: PressScene) {
  const screen = worldToScreen(world, VIEWPORT)
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_SIDE_PX
  canvas.height = CANVAS_SIDE_PX
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, CANVAS_SIDE_PX, CANVAS_SIDE_PX)
  const hook = renderHook(() =>
    useSelectionMove({
      session: { dispatch: vi.fn() } as unknown as EditorSession,
      graph,
      selectedIds,
      tool: 'select',
      viewport: VIEWPORT,
      preferences: DEFAULT_METRIC_PREFERENCES,
      activeFloorId: 'g',
      hiddenNodeIds,
    }),
  )
  const event = {
    clientX: screen.x,
    clientY: screen.y,
    button: PRIMARY_BUTTON,
    currentTarget: canvas,
  } as unknown as PointerEvent<HTMLCanvasElement>
  let consumed = false
  act(() => {
    consumed = hook.result.current.onPointerDown(event)
  })
  return { consumed, ghost: hook.result.current.ghost }
}

function pressAt(world: Point, graph: SceneGraph, selectedIds: ReadonlySet<string>) {
  return pressAmong(world, { graph, selectedIds })
}

function pressOnWall(selectedIds: ReadonlySet<string>) {
  return pressAt(ON_THE_WALL, sceneGraph({ walls: [wall] }), selectedIds)
}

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
