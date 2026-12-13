import { act, type RenderHookResult } from '@testing-library/react'
import type { PointerEvent } from 'react'
import type { PlanSelection } from './use-plan-selection'
import type { Viewport } from './viewport'

// scale 1 with a y offset of 4000 puts the shared world point (2000, 2000) at
// screen point (2000, 2000), so the fixtures read as one coordinate pair.
export const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 4000 } }

const CANVAS_SIDE_PX = 5000

export function buildCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_SIDE_PX
  canvas.height = CANVAS_SIDE_PX
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, CANVAS_SIDE_PX, CANVAS_SIDE_PX)
  // jsdom has no pointer-capture implementation; the hook calls these unconditionally.
  canvas.setPointerCapture = () => {}
  canvas.releasePointerCapture = () => {}
  canvas.hasPointerCapture = () => true
  return canvas
}

export type Selection = RenderHookResult<PlanSelection, unknown>

// A Shift-started marquee drag: press, then move past the drag threshold with
// shift held (locking the gesture into a marquee rather than a pan), then release.
export function dragMarquee(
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

// A primary-button press and release at the same screen point, with no drag
// between them, which the gesture underneath resolves as a click.
export function clickAt(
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
