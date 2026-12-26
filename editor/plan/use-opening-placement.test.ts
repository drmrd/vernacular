import { afterEach, describe, it, expect, vi } from 'vitest'
import { act, renderHook, cleanup } from '@testing-library/react'
import {
  linePath,
  createOpening,
  OPENING_NODE_PREFIX,
  type Opening,
  type SceneGraph,
  type WallSceneNode,
  type ProjectCommand,
  type PLACE_OPENING,
} from '../../core'
import { createSelectionStore } from '../../bridge'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { OpeningToolProvider, useOpeningTool } from './opening-tool-context'
import { useOpeningPlacement } from './use-opening-placement'
import type { Viewport } from './viewport'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 0 } }
const FLOOR_ID = 'g'
const WALL_THICKNESS_MM = 114
const WALL_LENGTH_MM = 2000
const DOOR_TYPE = 'single-swing-door'
// The wall runs along y = 0, so a click at y = 0 lands on it and a click 500 mm
// away is well clear of the catch distance, 12 mm at this scale of 1.
const WALL_MIDPOINT_X = 1000
const CLEAR_OF_WALL_Y = 500

function horizontalWall(): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:w1',
    kind: 'wall',
    floorId: FLOOR_ID,
    path: linePath({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }),
    thickness: WALL_THICKNESS_MM,
  })
}

function graphWithOneWall(): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls: [horizontalWall()],
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

function sessionWithOpenings(
  openings: readonly Opening[],
  dispatch: ReturnType<typeof vi.fn>,
): EditorSession {
  return {
    dispatch,
    getProject: () => ({ floors: [{ id: FLOOR_ID, openings }] }),
    undo: vi.fn(),
  } as unknown as EditorSession
}

// jsdom reports a zero-sized canvas, which would divide eventToCanvas by zero;
// pin the rect to the canvas's own pixel size so a click maps one-to-one.
function canvasAtOrigin(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: canvas.width, height: canvas.height }) as DOMRect
  return canvas
}

function clickAt(x: number, y: number) {
  return { clientX: x, clientY: y, currentTarget: canvasAtOrigin() } as unknown as Parameters<
    ReturnType<typeof useOpeningPlacement>['onPointerDown']
  >[0]
}

interface PlacementRun {
  tool?: ToolId
  openings?: readonly Opening[]
  at: { x: number; y: number }
}

function placeOpeningAt(run: PlacementRun) {
  const dispatch = vi.fn()
  const session = sessionWithOpenings(run.openings ?? [], dispatch)
  const { result } = renderHook(
    () => ({
      placement: useOpeningPlacement({
        session,
        graph: graphWithOneWall(),
        tool: run.tool ?? 'place-opening',
        viewport: VIEWPORT,
        placementType: DOOR_TYPE,
        selection: createSelectionStore(),
      }),
      opening: useOpeningTool(),
    }),
    { wrapper: OpeningToolProvider },
  )
  act(() => {
    result.current.placement.onPointerDown(clickAt(run.at.x, run.at.y))
  })
  return { dispatch, refusal: () => result.current.opening.placementRefusal }
}

function doorAt(position: number): Opening {
  return createOpening({ id: 'existing', type: DOOR_TYPE, hostWallId: 'w1', position })
}

describe('useOpeningPlacement', () => {
  it('places an opening on the wall under the click', () => {
    const run = placeOpeningAt({ at: { x: WALL_MIDPOINT_X, y: 0 } })

    expect(run.dispatch).toHaveBeenCalledTimes(1)
    expect(run.refusal()).toBeNull()
  })

  it('selects the opening it just placed', () => {
    const dispatch = vi.fn()
    const session = sessionWithOpenings([], dispatch)
    const selection = createSelectionStore()
    const { result } = renderHook(
      () =>
        useOpeningPlacement({
          session,
          graph: graphWithOneWall(),
          tool: 'place-opening',
          viewport: VIEWPORT,
          placementType: DOOR_TYPE,
          selection,
        }),
      { wrapper: OpeningToolProvider },
    )

    act(() => {
      result.current.onPointerDown(clickAt(WALL_MIDPOINT_X, 0))
    })

    const [command] = dispatch.mock.calls[0] as [ProjectCommand<typeof PLACE_OPENING>]
    expect(selection.getSelectedIds()).toEqual(
      new Set([`${OPENING_NODE_PREFIX}${command.params.opening.id}`]),
    )
  })

  it('says a click clear of every wall had nothing to host the opening', () => {
    const run = placeOpeningAt({ at: { x: WALL_MIDPOINT_X, y: CLEAR_OF_WALL_Y } })

    expect(run.dispatch).not.toHaveBeenCalled()
    expect(run.refusal()).toBe('no-host-wall')
  })

  it('distinguishes an overlap with an opening already in the wall from a miss', () => {
    const run = placeOpeningAt({
      openings: [doorAt(WALL_MIDPOINT_X)],
      at: { x: WALL_MIDPOINT_X, y: 0 },
    })

    expect(run.dispatch).not.toHaveBeenCalled()
    expect(run.refusal()).toBe('opening-overlap')
  })

  it('clears an earlier refusal when a later click lands', () => {
    const dispatch = vi.fn()
    const session = sessionWithOpenings([], dispatch)
    const { result } = renderHook(
      () => ({
        placement: useOpeningPlacement({
          session,
          graph: graphWithOneWall(),
          tool: 'place-opening',
          viewport: VIEWPORT,
          placementType: DOOR_TYPE,
          selection: createSelectionStore(),
        }),
        opening: useOpeningTool(),
      }),
      { wrapper: OpeningToolProvider },
    )

    act(() => {
      result.current.placement.onPointerDown(clickAt(WALL_MIDPOINT_X, CLEAR_OF_WALL_Y))
    })
    expect(result.current.opening.placementRefusal).toBe('no-host-wall')

    act(() => {
      result.current.placement.onPointerDown(clickAt(WALL_MIDPOINT_X, 0))
    })

    expect(result.current.opening.placementRefusal).toBeNull()
  })

  it('refuses nothing under another tool', () => {
    const run = placeOpeningAt({ tool: 'select', at: { x: WALL_MIDPOINT_X, y: CLEAR_OF_WALL_Y } })

    expect(run.dispatch).not.toHaveBeenCalled()
    expect(run.refusal()).toBeNull()
  })
})
