import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook, type RenderHookResult } from '@testing-library/react'
import type { PointerEvent } from 'react'

import { createSelectionStore } from '../../bridge'
import {
  createFloor,
  linePath,
  porchSceneNode,
  type ChimneySceneNode,
  type DimensionSceneNode,
  type FurnitureSceneNode,
  type RoomSceneNode,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'

import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { usePlanSelection, type PlanSelection } from './use-plan-selection'
import type { Viewport } from './viewport'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

function room(id: string, polygon: { x: number; y: number }[]): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id,
    kind: 'room',
    floorId: 'g',
    polygon,
    area: 0,
    clearPolygon: polygon,
  })
}

function dimension(
  id: string,
  start: { x: number; y: number },
  end: { x: number; y: number },
): DimensionSceneNode {
  return sceneNode<DimensionSceneNode>({
    id,
    kind: 'dimension',
    floorId: 'g',
    start,
    end,
    offset: 0,
    length: 0,
  })
}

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

// A room spanning x in [0, 4000] and y in [0, 4000], with a dimension line
// crossing straight through its middle at y = 2000, sharing the point (2000, 2000).
function graphWithDimensionOverRoom(): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls: [],
    rooms: [
      room('room:a', [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 4000 },
        { x: 0, y: 4000 },
      ]),
    ],
    underlays: [],
    openings: [],
    dimensions: [dimension('dimension:d1', { x: 0, y: 2000 }, { x: 4000, y: 2000 })],
    stairs: [],
    furniture: [],
  })
}

// A wall and a dimension both fully inside the rectangle the marquee drag below sweeps out.
function graphWithWallAndDimension(): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls: [wall('wall:a', { x: 100, y: 100 }, { x: 900, y: 900 })],
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [dimension('dimension:d1', { x: 100, y: 500 }, { x: 900, y: 500 })],
    stairs: [],
    furniture: [],
  })
}

// scale 1 with a y offset of 4000 puts the shared world point (2000, 2000) at
// screen point (2000, 2000), so the fixture below reads as one coordinate pair.
const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 4000 } }

function buildCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 5000
  canvas.height = 5000
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 5000, 5000)
  // jsdom has no pointer-capture implementation; the hook calls these unconditionally.
  canvas.setPointerCapture = () => {}
  canvas.releasePointerCapture = () => {}
  canvas.hasPointerCapture = () => true
  return canvas
}

const porch = porchSceneNode(samplePorch(), {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
})
// World (3000, 1200) is the middle of the sample porch deck; VIEWPORT flips y about 4000.
const PORCH_DECK_CLICK = { x: 3000, y: 2800 }

// A 200 mm square stack centered on the shared click point (2000, 2000).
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

function selectionAfterClick(
  graph: SceneGraph,
  options: { dimensionsVisible: boolean },
  at: { x: number; y: number } = { x: 2000, y: 2000 },
): ReadonlySet<string> {
  const selection = createSelectionStore()
  const plan = renderHook(() =>
    usePlanSelection({
      graph,
      selection,
      tool: 'select',
      viewport: VIEWPORT,
      setViewport: () => {},
      dimensionsVisible: options.dimensionsVisible,
    }),
  )
  clickAt(plan, buildCanvas(), at)
  return selection.getSelectedIds()
}

type Selection = RenderHookResult<PlanSelection, unknown>

// A primary-button press and release at the same screen point, with no drag
// between them, which the gesture underneath resolves as a click.
function clickAt(
  plan: Selection,
  canvas: HTMLCanvasElement,
  { shiftKey = false, ...at }: { x: number; y: number; shiftKey?: boolean },
): void {
  const event = {
    clientX: at.x,
    clientY: at.y,
    currentTarget: canvas,
    button: 0,
    shiftKey,
  } as unknown as PointerEvent<HTMLCanvasElement>
  act(() => {
    plan.result.current.onPointerDown(event)
  })
  act(() => {
    plan.result.current.onPointerUp(event)
  })
}

// A Shift-started marquee drag: press, then move past the drag threshold with
// shift held (locking the gesture into a marquee rather than a pan), then release.
function dragMarquee(
  plan: Selection,
  canvas: HTMLCanvasElement,
  sweep: { from: { x: number; y: number }; to: { x: number; y: number } },
): void {
  const base = { currentTarget: canvas, button: 0, shiftKey: true, pointerId: 1 }
  const down = {
    ...base,
    clientX: sweep.from.x,
    clientY: sweep.from.y,
  } as unknown as PointerEvent<HTMLCanvasElement>
  const move = {
    ...base,
    clientX: sweep.to.x,
    clientY: sweep.to.y,
  } as unknown as PointerEvent<HTMLCanvasElement>
  const up = {
    ...base,
    clientX: sweep.to.x,
    clientY: sweep.to.y,
  } as unknown as PointerEvent<HTMLCanvasElement>
  act(() => {
    plan.result.current.onPointerDown(down)
  })
  act(() => {
    plan.result.current.onPointerMove(move)
  })
  act(() => {
    plan.result.current.onPointerUp(up)
  })
}

describe('usePlanSelection', () => {
  it('selects a clicked furniture piece under its element key', () => {
    const piece = sceneNode<FurnitureSceneNode>({
      id: 'furniture:f1',
      kind: 'furniture',
      floorId: 'g',
      footprintCorners: [
        { x: 1700, y: 1700 },
        { x: 2300, y: 1700 },
        { x: 2300, y: 2300 },
        { x: 1700, y: 2300 },
      ],
      elevationZ: 0,
      height: 700,
      assetRef: { scope: 'user', contentHash: 'h' },
    })
    const base = graphWithDimensionOverRoom()
    const graph = sceneGraph({ rooms: base.rooms, dimensions: base.dimensions, furniture: [piece] })

    expect(selectionAfterClick(graph, { dimensionsVisible: true })).toEqual(
      new Set(['furniture:f1']),
    )
  })

  it('selects a clicked porch under its element key', () => {
    const graph = sceneGraph({ elements: { porch: [porch] } })

    expect(selectionAfterClick(graph, { dimensionsVisible: true }, PORCH_DECK_CLICK)).toEqual(
      new Set([`porch:${porch.element.id}`]),
    )
  })

  it('selects a clicked chimney stack under its element key', () => {
    const graph = sceneGraph({ elements: { chimney: [stack] } })

    expect(selectionAfterClick(graph, { dimensionsVisible: true })).toEqual(
      new Set(['chimney:stack']),
    )
  })

  it('selects nothing at a dimension when the dimensions overlay is hidden', () => {
    const graph = sceneGraph({
      dimensions: [dimension('dimension:d1', { x: 0, y: 2000 }, { x: 4000, y: 2000 })],
    })

    expect(selectionAfterClick(graph, { dimensionsVisible: false })).toEqual(new Set())
    expect(selectionAfterClick(graph, { dimensionsVisible: true })).toEqual(
      new Set(['dimension:d1']),
    )
  })

  it('selects the room beneath a dimension when the dimensions overlay is hidden', () => {
    const graph = graphWithDimensionOverRoom()
    const selection = createSelectionStore()
    const canvas = buildCanvas()

    const plan = renderHook(() =>
      usePlanSelection({
        graph,
        selection,
        tool: 'select',
        viewport: VIEWPORT,
        setViewport: () => {},
        dimensionsVisible: false,
      }),
    )

    clickAt(plan, canvas, { x: 2000, y: 2000 })

    expect(selection.getSelectedIds()).toEqual(new Set(['room:a']))
  })

  it('excludes a dimension from a marquee selection when the dimensions overlay is hidden', () => {
    const graph = graphWithWallAndDimension()
    const selection = createSelectionStore()
    const canvas = buildCanvas()

    const plan = renderHook(() =>
      usePlanSelection({
        graph,
        selection,
        tool: 'select',
        viewport: VIEWPORT,
        setViewport: () => {},
        dimensionsVisible: false,
      }),
    )

    // Screen (0, 4000) and (1000, 3000) map to world (0, 0) and (1000, 1000) under
    // VIEWPORT, a left-to-right drag windowing over both the wall and the dimension.
    dragMarquee(plan, canvas, { from: { x: 0, y: 4000 }, to: { x: 1000, y: 3000 } })

    expect(selection.getSelectedIds()).toEqual(new Set(['wall:a']))
  })
  it('toggles a chimney stack in and out of the selection on repeated shift-clicks', () => {
    const selection = createSelectionStore()
    selection.select('room:a')
    const plan = renderHook(() =>
      usePlanSelection({
        graph: sceneGraph({ elements: { chimney: [stack] } }),
        selection,
        tool: 'select',
        viewport: VIEWPORT,
        setViewport: () => {},
        dimensionsVisible: true,
      }),
    )
    const canvas = buildCanvas()

    clickAt(plan, canvas, { x: 2000, y: 2000, shiftKey: true })
    expect(selection.getSelectedIds()).toEqual(new Set(['room:a', 'chimney:stack']))

    clickAt(plan, canvas, { x: 2000, y: 2000, shiftKey: true })
    expect(selection.getSelectedIds()).toEqual(new Set(['room:a']))
  })
})
