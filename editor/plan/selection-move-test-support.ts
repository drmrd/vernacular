import { expect, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { createElement, type PointerEvent, type ReactNode } from 'react'

import {
  createSelectionStore,
  SelectionProvider,
  type EditorSession,
  type SelectionStore,
} from '../../bridge'
import {
  createFloor,
  DEFAULT_METRIC_PREFERENCES,
  linePath,
  porchSceneNode,
  roofSceneNode,
  BUILTIN_ELEMENT_KINDS,
  type ChimneySceneNode,
  type DimensionSceneNode,
  type ElementSceneNode,
  type FurnitureSceneNode,
  type PlanBounds,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  type StairSceneNode,
  type UnderlaySceneNode,
  type WallSceneNode,
} from '../../core'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { ElementEditorsProvider } from '../elements/element-editors-context'
import type { ElementEditorRegistry } from '../elements/element-editor'
import type { ToolId } from '../tools/active-tool-context'

import type { PreviewSegment } from './draw-plan'
import { PRIMARY_BUTTON } from './plan-pointer'
import { useSelectionMove } from './use-selection-move'
import { worldToScreen, type Viewport } from './viewport'

const CANVAS_SIDE_PX = 5000
const WALL_THICKNESS_MM = 114

export const BOX_SIDE_COUNT = 4

// scale 1 with a y offset of 4000 puts the world point (2000, 2000) at screen point (2000, 2000).
export const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 4000 } }
export const ON_THE_WALL = { x: 2000, y: 2000 }
// The image spans 1000 mm toward +x and 800 mm toward -y from its top-left corner (500, 2000).
export const ON_THE_UNDERLAY = { x: 1000, y: 1500 }
export const SOUTH_EAVE_MIDPOINT = { x: 5000, y: -400 }

/** A wall node on the ground floor, running from `start` to `end`. */
export function wallBetween(id: string, start: Point, end: Point): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id,
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: WALL_THICKNESS_MM,
  })
}

export const wall = wallBetween('wall:a', { x: 0, y: 2000 }, { x: 4000, y: 2000 })

export const underlay = sceneNode<UnderlaySceneNode>({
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
export const roof = roofSceneNode(sampleRoof(HIP_KINDS), hostFloor)

export const stack: ChimneySceneNode = {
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

export const stair = sceneNode<StairSceneNode>({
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

export const porch = porchSceneNode(samplePorch(), {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
})

export const chair = sceneNode<FurnitureSceneNode>({
  id: 'furniture:chair',
  kind: 'furniture',
  floorId: 'g',
  footprintCorners: [
    { x: 1000, y: 500 },
    { x: 1400, y: 500 },
    { x: 1400, y: 900 },
    { x: 1000, y: 900 },
  ],
  elevationZ: 0,
  height: 800,
  assetRef: { scope: 'project', contentHash: 'deadbeef' },
})

export const dimension = sceneNode<DimensionSceneNode>({
  id: 'dimension:d',
  kind: 'dimension',
  floorId: 'g',
  start: { x: 0, y: 500 },
  end: { x: 4000, y: 500 },
  offset: 0,
  length: 4000,
})

const ROOM_OUTLINE = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 2000 },
  { x: 0, y: 2000 },
]

export const room = sceneNode<RoomSceneNode>({
  id: 'room:r',
  kind: 'room',
  floorId: 'g',
  polygon: ROOM_OUTLINE,
  clearPolygon: ROOM_OUTLINE,
  area: 8,
})

export interface PressScene {
  graph: SceneGraph
  selectedIds: ReadonlySet<string>
  hiddenNodeIds?: ReadonlySet<string>
}

export interface SelectionMoveOptions {
  tool?: ToolId
  editors?: ElementEditorRegistry
}

function pointerEventAt(world: Point, button: number): PointerEvent<HTMLCanvasElement> {
  const screen = worldToScreen(world, VIEWPORT)
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_SIDE_PX
  canvas.height = CANVAS_SIDE_PX
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, CANVAS_SIDE_PX, CANVAS_SIDE_PX)
  canvas.setPointerCapture = vi.fn()
  canvas.releasePointerCapture = vi.fn()
  return {
    clientX: screen.x,
    clientY: screen.y,
    button,
    currentTarget: canvas,
  } as unknown as PointerEvent<HTMLCanvasElement>
}

function providersFor(selection: SelectionStore, editors?: ElementEditorRegistry) {
  return ({ children }: { children: ReactNode }): ReactNode => {
    const inner = editors
      ? createElement(ElementEditorsProvider, { value: editors, children })
      : children
    return createElement(SelectionProvider, { store: selection, children: inner })
  }
}

/**
 * A session whose transactions send the commands they hold to `dispatch` when they commit and
 * send nothing when discarded, so a drag reads as the commands it ended with.
 */
function sessionSendingCommitsTo(dispatch: (command: unknown) => void): EditorSession {
  const beginTransaction = () => {
    let held: readonly unknown[] = []
    return {
      replace: (commands: readonly unknown[]) => {
        held = commands
        return { status: 'unchanged' }
      },
      commit: () => {
        held.forEach((command) => dispatch(command))
        held = []
        return { status: 'unchanged' }
      },
      discard: () => {
        held = []
      },
      isOpen: () => true,
    }
  }
  return { dispatch, beginTransaction } as unknown as EditorSession
}

/** Mounts the hook once, so a drag can press, move, and release through the same state. */
export function mountSelectionMove(scene: PressScene, options: SelectionMoveOptions = {}) {
  const { tool = 'select', editors } = options
  const dispatch = vi.fn()
  const session = sessionSendingCommitsTo(dispatch)
  const selection = createSelectionStore()
  selection.setSelection([...scene.selectedIds].map(elementRefOf))
  const wrapper = providersFor(selection, editors)
  const deps: Parameters<typeof useSelectionMove>[0] = {
    session,
    graph: scene.graph,
    selectedIds: selection.getSelectedIds(),
    tool,
    viewport: VIEWPORT,
    preferences: DEFAULT_METRIC_PREFERENCES,
    hiddenNodeIds: scene.hiddenNodeIds ?? new Set(),
    activeFloorId: null,
    layer: 'all',
  }
  const hook = renderHook(() => useSelectionMove(deps), { wrapper })
  const send = (handler: 'onPointerDown' | 'onPointerMove' | 'onPointerUp', event: unknown) => {
    let consumed = false
    act(() => {
      consumed = hook.result.current[handler](event as PointerEvent<HTMLCanvasElement>)
    })
    return consumed
  }
  return {
    dispatch,
    selection,
    press: (world: Point, button = PRIMARY_BUTTON) =>
      send('onPointerDown', pointerEventAt(world, button)),
    move: (world: Point) => send('onPointerMove', pointerEventAt(world, PRIMARY_BUTTON)),
    release: (world: Point) => send('onPointerUp', pointerEventAt(world, PRIMARY_BUTTON)),
    // Read loosely: a preview that is not drawn at all reads as none.
    ghost: (): readonly PreviewSegment[] =>
      (hook.result.current as { ghost?: readonly PreviewSegment[] }).ghost ?? [],
    readout: () => hook.result.current.readout,
  }
}

export function pressAmong(world: Point, scene: PressScene) {
  const mounted = mountSelectionMove(scene)
  const consumed = mounted.press(world)
  return { consumed, ghost: mounted.ghost() }
}

export function pressAt(world: Point, graph: SceneGraph, selectedIds: ReadonlySet<string>) {
  return pressAmong(world, { graph, selectedIds })
}

export function pressOnWall(selectedIds: ReadonlySet<string>) {
  return pressAt(ON_THE_WALL, sceneGraph({ walls: [wall] }), selectedIds)
}

export function boundsOf(node: ElementSceneNode, kinds = BUILTIN_ELEMENT_KINDS): PlanBounds {
  return kinds.kind(node.kind)!.bounds(node)
}

function cornersOf({ min, max }: PlanBounds): Point[] {
  return [min, { x: max.x, y: min.y }, max, { x: min.x, y: max.y }]
}

/** Passes when the four segments walk once around `bounds`, starting at its low corner. */
export function expectBoxOutlineOf(segments: readonly PreviewSegment[], bounds: PlanBounds): void {
  const corners = cornersOf(bounds)
  expect(segments).toHaveLength(BOX_SIDE_COUNT)
  expect(segments[0]!.start).toEqual(bounds.min)
  segments.forEach((segment, position) => {
    expect(segment.end).toEqual(segments[(position + 1) % BOX_SIDE_COUNT]!.start)
  })
  expect(corners).toEqual(expect.arrayContaining(segments.map((segment) => segment.start)))
  expect(new Set(segments.map(({ start }) => `${start.x},${start.y}`)).size).toBe(BOX_SIDE_COUNT)
}
