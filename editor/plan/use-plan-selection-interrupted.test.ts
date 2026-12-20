import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'

import { createSelectionStore } from '../../bridge'
import { linePath, type WallSceneNode } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { buildCanvas, VIEWPORT } from './plan-selection-test-support'
import { usePlanSelection } from './use-plan-selection'

afterEach(cleanup)

const WALL_THICKNESS_MM = 114
const wall = sceneNode<WallSceneNode>({
  id: 'wall:a',
  kind: 'wall',
  floorId: 'g',
  path: linePath({ x: 300, y: 300 }, { x: 700, y: 700 }),
  thickness: WALL_THICKNESS_MM,
})

// A screen point far from the wall, so that a press there grabs nothing.
const PRESS = { x: 3000, y: 3000 }
const MOUSE_ID = 1
const FINGER_ID = 2
const OTHER_FINGER_ID = 3
const TOUCH_THRESHOLD_PX = 10
const BELOW_TOUCH_THRESHOLD_PX = 8
const FAR_PX = 200

interface Pointer {
  readonly pointerId: number
  readonly pointerType: string
}

const MOUSE: Pointer = { pointerId: MOUSE_ID, pointerType: 'mouse' }
const FINGER: Pointer = { pointerId: FINGER_ID, pointerType: 'touch' }
const OTHER_FINGER: Pointer = { pointerId: OTHER_FINGER_ID, pointerType: 'touch' }

function mountSelection() {
  const selection = createSelectionStore()
  selection.setSelection([{ kind: 'wall', id: 'a' }])
  const setViewport = vi.fn()
  const plan = renderHook(() =>
    usePlanSelection({
      graph: sceneGraph({ walls: [wall] }),
      selection,
      tool: 'select',
      viewport: VIEWPORT,
      setViewport,
      hiddenNodeIds: new Set(),
    }),
  )
  const canvas = buildCanvas()
  type Handler = 'onPointerDown' | 'onPointerMove' | 'onPointerUp'
  type Interrupt = 'onPointerCancel' | 'onLostPointerCapture'
  const send = (
    handler: Handler | Interrupt,
    at: { x: number; y: number },
    who: Pointer & { shiftKey: boolean },
  ) => {
    const event = {
      ...who,
      clientX: at.x,
      clientY: at.y,
      button: 0,
      buttons: handler === 'onPointerUp' ? 0 : 1,
      currentTarget: canvas,
    } as unknown as PointerEvent<HTMLCanvasElement>
    act(() => void plan.result.current[handler](event))
  }
  const by = (dx: number) => ({ x: PRESS.x + dx, y: PRESS.y })
  return {
    selected: () => selection.getSelectedIds(),
    marquee: () => plan.result.current.marquee,
    panning: () => plan.result.current.panning,
    viewportMoves: () => setViewport.mock.calls.length,
    press: (who: Pointer = MOUSE, shift = true) =>
      send('onPointerDown', PRESS, { ...who, shiftKey: shift }),
    move: (dx: number, who: Pointer = MOUSE, shift = true) =>
      send('onPointerMove', by(dx), { ...who, shiftKey: shift }),
    release: (dx: number, who: Pointer = MOUSE, shift = true) =>
      send('onPointerUp', by(dx), { ...who, shiftKey: shift }),
    interrupt: (type: Interrupt, who: Pointer = MOUSE) =>
      send(type, PRESS, { ...who, shiftKey: true }),
  }
}

describe.each([['onPointerCancel' as const], ['onLostPointerCapture' as const]])(
  'a drag across the plan that the browser interrupts with %s',
  (interrupt) => {
    it('ends a marquee with the selection unchanged and the rectangle gone', () => {
      const plan = mountSelection()
      plan.press()
      plan.move(FAR_PX)
      expect(plan.marquee()).toBeDefined()

      plan.interrupt(interrupt)
      plan.release(FAR_PX)

      expect(plan.marquee()).toBeUndefined()
      expect(plan.selected()).toEqual(new Set(['wall:a']))
    })

    it('ends a pan, so a later move does not pan on', () => {
      const plan = mountSelection()
      plan.press(MOUSE, false)
      plan.move(FAR_PX, MOUSE, false)
      expect(plan.panning()).toBe(true)
      const panned = plan.viewportMoves()

      plan.interrupt(interrupt)
      plan.move(FAR_PX * 2, MOUSE, false)

      expect(plan.panning()).toBe(false)
      expect(plan.viewportMoves()).toBe(panned)
    })
  },
)

describe('a drag across the plan by touch', () => {
  it('is no marquee yet after 8 px, and is one at 10 px', () => {
    const plan = mountSelection()
    plan.press(FINGER)

    plan.move(BELOW_TOUCH_THRESHOLD_PX, FINGER)
    expect(plan.marquee()).toBeUndefined()

    plan.move(TOUCH_THRESHOLD_PX, FINGER)
    expect(plan.marquee()).toBeDefined()
  })

  it('is no pan yet after 8 px, and is one at 10 px', () => {
    const plan = mountSelection()
    plan.press(FINGER, false)

    plan.move(BELOW_TOUCH_THRESHOLD_PX, FINGER, false)
    expect(plan.panning()).toBe(false)

    plan.move(TOUCH_THRESHOLD_PX, FINGER, false)
    expect(plan.panning()).toBe(true)
  })

  it('leaves the selection alone when the finger lifts after 8 px', () => {
    const plan = mountSelection()
    plan.press(FINGER)
    plan.move(BELOW_TOUCH_THRESHOLD_PX, FINGER)

    plan.release(BELOW_TOUCH_THRESHOLD_PX, FINGER)

    expect(plan.selected()).toEqual(new Set(['wall:a']))
  })
})

describe('a second finger during a marquee or a pan', () => {
  it('is ignored by a marquee, which the first finger finishes', () => {
    const plan = mountSelection()
    plan.press(FINGER)
    plan.move(FAR_PX, FINGER)
    const rectangle = plan.marquee()

    plan.press(OTHER_FINGER)
    plan.move(FAR_PX * 2, OTHER_FINGER)
    plan.interrupt('onPointerCancel', OTHER_FINGER)
    plan.release(FAR_PX * 2, OTHER_FINGER)

    expect(plan.marquee()).toEqual(rectangle)
    expect(plan.selected()).toEqual(new Set(['wall:a']))
    plan.release(FAR_PX, FINGER)
    expect(plan.marquee()).toBeUndefined()
    expect(plan.selected()).toEqual(new Set())
  })

  it('is ignored by a pan, which the first finger keeps', () => {
    const plan = mountSelection()
    plan.press(FINGER, false)
    plan.move(FAR_PX, FINGER, false)
    const panned = plan.viewportMoves()

    plan.press(OTHER_FINGER, false)
    plan.move(FAR_PX * 2, OTHER_FINGER, false)
    plan.release(FAR_PX * 2, OTHER_FINGER, false)

    expect(plan.panning()).toBe(true)
    expect(plan.viewportMoves()).toBe(panned)
  })
})
