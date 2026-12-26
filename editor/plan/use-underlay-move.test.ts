import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'
import {
  createEmptyProject,
  createFloor,
  createUnderlay,
  moveUnderlay,
  UNDERLAY_NODE_PREFIX,
  type Underlay,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import type { ToolId } from '../tools/active-tool-context'
import { clickTargetOver } from './click-target-test-support'
import { PRIMARY_BUTTON } from './plan-pointer'
import { useUnderlayMove } from './use-underlay-move'
import { recordSentCommands } from './sent-commands-test-support'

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

const START_OFFSET = { x: 1000, y: 500 }

function projectWithUnderlay() {
  const project = createEmptyProject({
    name: 'House',
    period: 'modern',
    units: 'metric',
    appVersion: '0.0.0',
  })
  const underlay: Underlay = {
    ...createUnderlay({
      image: { scope: 'project', contentHash: 'sha256-abc' },
      width: 800,
      height: 600,
    }),
    id: UNDERLAY_ID,
    placement: { offset: START_OFFSET, millimetersPerPixel: 10, rotation: 0 },
  }
  project.floors = [{ ...createFloor('Ground', { id: FLOOR_ID }), underlays: [underlay] }]
  return project
}

function buildCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_SIDE_PX
  canvas.height = CANVAS_SIDE_PX
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, CANVAS_SIDE_PX, CANVAS_SIDE_PX)
  return canvas
}

function openSelectedUnderlay(tool: ToolId = 'select') {
  const session = createEditorSession(projectWithUnderlay())
  const sent = recordSentCommands(session)
  const canvas = buildCanvas()
  const setPointerCapture = vi.fn()
  canvas.setPointerCapture = setPointerCapture
  canvas.releasePointerCapture = vi.fn()
  const hook = renderHook(() =>
    useUnderlayMove({
      session,
      graph: session.getSceneGraph(),
      selectedIds: new Set([`${UNDERLAY_NODE_PREFIX}${UNDERLAY_ID}`]),
      tool,
      viewport: IDENTITY_VIEWPORT,
      activeFloorId: FLOOR_ID,
      clickTargetAt: clickTargetOver(session.getSceneGraph(), IDENTITY_VIEWPORT),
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
    sentTypes: sent.types,
    sentCommands: sent.commands,
    session,
    sessionOffset: () => session.getProject().floors[0]?.underlays[0]?.placement.offset,
    graphOffset: () => session.getSceneGraph().underlays[0]?.placement.offset,
    setPointerCapture,
    press: (at: ScreenPoint) => act(() => void hook.result.current.onPointerDown(pointerAt(at))),
    cancel: () => consume(() => hook.result.current.onPointerCancel(pointerAt(PRESS_ON_UNDERLAY))),
    moveConsumed: (at: ScreenPoint) =>
      consume(() => hook.result.current.onPointerMove(pointerAt(at))),
    move: (at: ScreenPoint) => act(() => void hook.result.current.onPointerMove(pointerAt(at))),
    release: (at: ScreenPoint) => act(() => void hook.result.current.onPointerUp(pointerAt(at))),
  }
}

describe('useUnderlayMove', () => {
  it('shows the moved underlay in the session and the scene graph once, and commits one move on release', () => {
    const drag = openSelectedUnderlay()

    drag.press(PRESS_ON_UNDERLAY)
    drag.move(FIRST_MOVE)
    drag.move(RELEASE)

    expect(drag.sessionOffset()).toEqual({ x: 1100, y: 450 })
    expect(drag.graphOffset()).toEqual({ x: 1100, y: 450 })
    expect(drag.session.getCommittedProject().floors[0]?.underlays[0]?.placement.offset).toEqual(
      START_OFFSET,
    )
    expect(drag.sentTypes()).toEqual([])

    drag.release(RELEASE)

    expect(drag.sentCommands()).toEqual([moveUnderlay(FLOOR_ID, UNDERLAY_ID, TOTAL_WORLD_DELTA)])
    expect(drag.sessionOffset()).toEqual({ x: 1100, y: 450 })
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

    expect(drag.sentTypes()).toEqual([])
    expect(drag.sessionOffset()).toEqual(START_OFFSET)
    expect(drag.session.canUndo()).toBe(false)
    expect(drag.moveConsumed(RELEASE)).toBe(false)
  })

  it('ignores a pointer cancel when no underlay drag is in progress', () => {
    const drag = openSelectedUnderlay()

    expect(drag.cancel()).toBe(false)
  })
})
