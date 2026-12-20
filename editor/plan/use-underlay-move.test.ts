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
import type { ToolId } from '../tools/active-tool-context'
import { PRIMARY_BUTTON } from './plan-pointer'
import { useUnderlayMove } from './use-underlay-move'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

const UNDERLAY_ID = 'a'
const FLOOR_ID = 'floor-1'
const CANVAS_SIDE_PX = 8000
const IDENTITY_VIEWPORT = { scale: 1 }
const PRESS_ON_UNDERLAY = { x: 3000, y: 1000 }
const FIRST_MOVE = { x: 3040, y: 1030 }
const RELEASE = { x: 3100, y: 1050 }
const POINTER_ID = 7
const OFF_UNDERLAY = { x: 7900, y: 7900 }
// Screen y points down while world y points up, so a 50 px downward drag is -50 in world y.
const TOTAL_WORLD_DELTA = { x: 100, y: -50 }

interface ScreenPoint {
  x: number
  y: number
}

const node: UnderlaySceneNode = sceneNode<UnderlaySceneNode>({
  id: `${UNDERLAY_NODE_PREFIX}${UNDERLAY_ID}`,
  kind: 'underlay',
  floorId: FLOOR_ID,
  source: { kind: 'raster', image: { scope: 'project', contentHash: 'sha256-abc' } },
  width: 800,
  height: 600,
  placement: { offset: { x: 1000, y: 500 }, millimetersPerPixel: 10, rotation: 0 },
  opacity: 1,
  visible: true,
})

const drawables: readonly DrawableUnderlay[] = [
  { node, image: { width: node.width, height: node.height } },
]

const graph: SceneGraph = sceneGraph({
  nodes: [],
  walls: [],
  rooms: [],
  underlays: [node],
  openings: [],
  dimensions: [],
  stairs: [],
  furniture: [],
})

function buildCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_SIDE_PX
  canvas.height = CANVAS_SIDE_PX
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, CANVAS_SIDE_PX, CANVAS_SIDE_PX)
  return canvas
}

function openSelectedUnderlay(tool: ToolId = 'select') {
  const dispatch = vi.fn()
  const session = { dispatch } as unknown as EditorSession
  const canvas = buildCanvas()
  const setPointerCapture = vi.fn()
  canvas.setPointerCapture = setPointerCapture
  canvas.releasePointerCapture = vi.fn()
  const hook = renderHook(() =>
    useUnderlayMove({
      session,
      graph,
      selectedIds: new Set([node.id]),
      tool,
      viewport: IDENTITY_VIEWPORT,
      activeFloorId: FLOOR_ID,
    }),
  )
  const consume = (handler: () => boolean) => {
    let consumed = false
    act(() => {
      consumed = handler()
    })
    return consumed
  }
  const pointerAt = (at: ScreenPoint) =>
    ({
      clientX: at.x,
      clientY: at.y,
      button: PRIMARY_BUTTON,
      pointerId: POINTER_ID,
      currentTarget: canvas,
    }) as unknown as PointerEvent<HTMLCanvasElement>
  return {
    dispatch,
    setPointerCapture,
    press: (at: ScreenPoint) => act(() => void hook.result.current.onPointerDown(pointerAt(at))),
    cancel: () => consume(() => hook.result.current.onPointerCancel(pointerAt(PRESS_ON_UNDERLAY))),
    moveConsumed: (at: ScreenPoint) =>
      consume(() => hook.result.current.onPointerMove(pointerAt(at))),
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

  it('captures the pointer once the press has travelled far enough to be a drag', () => {
    const drag = openSelectedUnderlay()

    drag.press(PRESS_ON_UNDERLAY)
    expect(drag.setPointerCapture).not.toHaveBeenCalled()

    drag.move(FIRST_MOVE)
    expect(drag.setPointerCapture).toHaveBeenCalledWith(POINTER_ID)
  })

  it('does not capture the pointer when the press is off the underlay', () => {
    const drag = openSelectedUnderlay()

    drag.press(OFF_UNDERLAY)

    expect(drag.setPointerCapture).not.toHaveBeenCalled()
  })

  it('does not capture the pointer when another tool is active', () => {
    const drag = openSelectedUnderlay('draw-wall')

    drag.press(PRESS_ON_UNDERLAY)

    expect(drag.setPointerCapture).not.toHaveBeenCalled()
  })

  it('ends the drag without a command when the pointer is cancelled', () => {
    const drag = openSelectedUnderlay()
    drag.press(PRESS_ON_UNDERLAY)
    drag.move(FIRST_MOVE)

    expect(drag.cancel()).toBe(true)

    expect(drag.dispatch).not.toHaveBeenCalled()
    expect(drag.preview()).toBe(drawables)
    expect(drag.moveConsumed(RELEASE)).toBe(false)
  })

  it('ignores a pointer cancel when no underlay drag is in progress', () => {
    const drag = openSelectedUnderlay()

    expect(drag.cancel()).toBe(false)
  })
})
