import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'
import type { EditorSession } from '../../bridge'
import {
  moveUnderlay,
  UNDERLAY_NODE_PREFIX,
  type SceneGraph,
  type UnderlaySceneNode,
} from '../../core'
import type { DrawableUnderlay } from './draw-underlay'
import { useUnderlayMove } from './use-underlay-move'

afterEach(cleanup)

const UNDERLAY_ID = 'a'
const FLOOR_ID = 'floor-1'
const CANVAS_SIDE_PX = 8000
const IDENTITY_VIEWPORT = { scale: 1 }
const PRIMARY_BUTTON = 0
const PRESS_ON_UNDERLAY = { x: 3000, y: 1000 }
const FIRST_MOVE = { x: 3040, y: 1030 }
const RELEASE = { x: 3100, y: 1050 }
// Screen y points down while world y points up, so a 50 px downward drag is -50 in world y.
const TOTAL_WORLD_DELTA = { x: 100, y: -50 }

interface ScreenPoint {
  x: number
  y: number
}

const node: UnderlaySceneNode = {
  id: `${UNDERLAY_NODE_PREFIX}${UNDERLAY_ID}`,
  kind: 'underlay',
  floorId: FLOOR_ID,
  source: { kind: 'raster', image: { scope: 'project', contentHash: 'sha256-abc' } },
  width: 800,
  height: 600,
  placement: { offset: { x: 1000, y: 500 }, millimetersPerPixel: 10, rotation: 0 },
  opacity: 1,
  visible: true,
}

const drawables: readonly DrawableUnderlay[] = [
  { node, image: { width: node.width, height: node.height } },
]

const graph: SceneGraph = {
  nodes: [],
  walls: [],
  rooms: [],
  underlays: [node],
  openings: [],
  dimensions: [],
  stairs: [],
  furniture: [],
}

function buildCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_SIDE_PX
  canvas.height = CANVAS_SIDE_PX
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, CANVAS_SIDE_PX, CANVAS_SIDE_PX)
  return canvas
}

function openSelectedUnderlay() {
  const dispatch = vi.fn()
  const session = { dispatch } as unknown as EditorSession
  const canvas = buildCanvas()
  const hook = renderHook(() =>
    useUnderlayMove({
      session,
      graph,
      selectedIds: new Set([node.id]),
      tool: 'select',
      viewport: IDENTITY_VIEWPORT,
      activeFloorId: FLOOR_ID,
    }),
  )
  const pointerAt = (at: ScreenPoint) =>
    ({
      clientX: at.x,
      clientY: at.y,
      button: PRIMARY_BUTTON,
      currentTarget: canvas,
    }) as unknown as PointerEvent<HTMLCanvasElement>
  return {
    dispatch,
    press: (at: ScreenPoint) => act(() => void hook.result.current.onPointerDown(pointerAt(at))),
    move: (at: ScreenPoint) => act(() => void hook.result.current.onPointerMove(pointerAt(at))),
    release: (at: ScreenPoint) => act(() => void hook.result.current.onPointerUp(pointerAt(at))),
    preview: () => hook.result.current.previewUnderlays(drawables),
  }
}

describe('useUnderlayMove live preview', () => {
  it('previews the grabbed underlay during pointer moves and dispatches one move on release', () => {
    const drag = openSelectedUnderlay()

    drag.press(PRESS_ON_UNDERLAY)
    drag.move(FIRST_MOVE)
    drag.move(RELEASE)

    expect(drag.preview()).toEqual([
      {
        ...drawables[0],
        node: {
          ...node,
          placement: { ...node.placement, offset: { x: 1100, y: 450 } },
        },
      },
    ])
    expect(drag.dispatch).not.toHaveBeenCalled()

    drag.release(RELEASE)

    expect(drag.dispatch).toHaveBeenCalledTimes(1)
    expect(drag.dispatch).toHaveBeenCalledWith(
      moveUnderlay(FLOOR_ID, UNDERLAY_ID, TOTAL_WORLD_DELTA),
    )
    expect(drag.preview()).toBe(drawables)
  })
})
