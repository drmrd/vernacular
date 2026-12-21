import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlanGestureInput } from './plan-gesture'
import { usePlanGesture } from './use-plan-gesture'
import { screenToWorld, type Viewport } from './viewport'

afterEach(cleanup)

const VIEWPORT: Viewport = { scale: 0.5, offset: { x: 10, y: 20 } }
const CANVAS_SIZE = { width: 800, height: 600 }
// The canvas is shown at half its backing size, so each client pixel is two canvas pixels.
const SHOWN_SIZE = { width: 400, height: 300 }
const POINTER_ID = 7
const SECONDARY_BUTTON = 2
const MOUSE_DRAG_CLIENT_PX = 2
const TOUCH_DRAG_CLIENT_PX = 5

function Surface({ onInput }: { onInput: (input: PlanGestureInput) => void }) {
  const gesture = usePlanGesture({ viewport: VIEWPORT, onInput })
  return (
    <canvas
      aria-label="Surface"
      {...CANVAS_SIZE}
      onPointerDown={gesture.onPointerDown}
      onPointerMove={gesture.onPointerMove}
      onPointerUp={gesture.onPointerUp}
      onPointerCancel={gesture.onPointerCancel}
      onLostPointerCapture={gesture.onLostPointerCapture}
      onPointerLeave={gesture.onHeldPointerLeave}
    />
  )
}

function mountSurface() {
  const onInput = vi.fn<(input: PlanGestureInput) => void>()
  render(<Surface onInput={onInput} />)
  const canvas = screen.getByLabelText('Surface') as HTMLCanvasElement
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, SHOWN_SIZE.width, SHOWN_SIZE.height)
  const setPointerCapture = vi.fn()
  const releasePointerCapture = vi.fn()
  canvas.setPointerCapture = setPointerCapture
  canvas.releasePointerCapture = releasePointerCapture
  canvas.hasPointerCapture = () => true
  const fire = (type: string, client: { x: number; y: number }, fired: Fired = {}) =>
    fireEvent(canvas, pointerEventOf(type, client, fired))
  return { fire, onInput, setPointerCapture, releasePointerCapture }
}

interface Fired {
  readonly pointerType?: string
  readonly button?: number
  readonly pointerId?: number
}

function pointerEventOf(type: string, client: { x: number; y: number }, fired: Fired): MouseEvent {
  const { pointerType = 'mouse', button = 0, pointerId = POINTER_ID } = fired
  const event = new MouseEvent(type, {
    bubbles: true,
    clientX: client.x,
    clientY: client.y,
    button,
  })
  Object.defineProperty(event, 'pointerId', { value: pointerId })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  return event
}

const PRESS_CLIENT = { x: 100, y: 80 }

function planPointOfClient(client: { x: number; y: number }) {
  return screenToWorld({ x: client.x * 2, y: client.y * 2 }, VIEWPORT)
}

function pastMouseThreshold(extra = 0) {
  return { x: PRESS_CLIENT.x + MOUSE_DRAG_CLIENT_PX + extra, y: PRESS_CLIENT.y }
}

describe('the pointer events of the plan', () => {
  it('reach the callback as inputs at plan millimeters, through the shown size of the canvas', () => {
    const { fire, onInput } = mountSurface()
    const end = pastMouseThreshold(10)

    fire('pointermove', PRESS_CLIENT)
    fire('pointerdown', PRESS_CLIENT)
    fire('pointermove', end)
    fire('pointerup', end)

    expect(onInput.mock.calls.map(([input]) => input)).toEqual([
      { type: 'move', at: planPointOfClient(PRESS_CLIENT) },
      { type: 'press', at: planPointOfClient(PRESS_CLIENT) },
      { type: 'drag', from: planPointOfClient(PRESS_CLIENT), at: planPointOfClient(end) },
      { type: 'release', at: planPointOfClient(end), dragged: true },
    ])
  })

  it('start nothing for a press with a button that is not the primary one', () => {
    const { fire, onInput, setPointerCapture } = mountSurface()

    fire('pointerdown', PRESS_CLIENT, { button: SECONDARY_BUTTON })
    fire('pointermove', pastMouseThreshold(20))

    expect(onInput.mock.calls.map(([input]) => input.type)).toEqual(['move'])
    expect(setPointerCapture).not.toHaveBeenCalled()
  })
})

describe('capturing the pointer', () => {
  it('waits for the press to become a drag, then captures it once for its pointer', () => {
    const { fire, setPointerCapture } = mountSurface()

    fire('pointerdown', PRESS_CLIENT)
    fire('pointermove', { x: PRESS_CLIENT.x + 1, y: PRESS_CLIENT.y })
    expect(setPointerCapture).not.toHaveBeenCalled()

    fire('pointermove', pastMouseThreshold())
    fire('pointermove', pastMouseThreshold(30))

    expect(setPointerCapture).toHaveBeenCalledTimes(1)
    expect(setPointerCapture).toHaveBeenCalledWith(POINTER_ID)
  })

  it('never captures a click, and has nothing to release after it', () => {
    const { fire, setPointerCapture, releasePointerCapture } = mountSurface()

    fire('pointerdown', PRESS_CLIENT)
    fire('pointerup', PRESS_CLIENT)

    expect(setPointerCapture).not.toHaveBeenCalled()
    expect(releasePointerCapture).not.toHaveBeenCalled()
  })

  it('uses the larger threshold for a touch before it captures', () => {
    const { fire, setPointerCapture } = mountSurface()
    const touch = { pointerType: 'touch' }

    fire('pointerdown', PRESS_CLIENT, touch)
    fire('pointermove', pastMouseThreshold(), touch)
    expect(setPointerCapture).not.toHaveBeenCalled()

    fire('pointermove', { x: PRESS_CLIENT.x + TOUCH_DRAG_CLIENT_PX, y: PRESS_CLIENT.y }, touch)
    expect(setPointerCapture).toHaveBeenCalledWith(POINTER_ID)
  })

  it('releases the pointer when the drag is released', () => {
    const { fire, releasePointerCapture } = mountSurface()

    fire('pointerdown', PRESS_CLIENT)
    fire('pointermove', pastMouseThreshold())
    fire('pointerup', pastMouseThreshold())

    expect(releasePointerCapture).toHaveBeenCalledTimes(1)
    expect(releasePointerCapture).toHaveBeenCalledWith(POINTER_ID)
  })
})

describe('a press that leaves the canvas before it is a drag', () => {
  it('is captured for its pointer, so that its release still arrives', () => {
    const { fire, setPointerCapture } = mountSurface()
    fire('pointerdown', PRESS_CLIENT)

    fire('pointerout', PRESS_CLIENT)

    expect(setPointerCapture).toHaveBeenCalledTimes(1)
    expect(setPointerCapture).toHaveBeenCalledWith(POINTER_ID)
  })

  it('captures nothing for the leave of another pointer', () => {
    const { fire, setPointerCapture } = mountSurface()
    fire('pointerdown', PRESS_CLIENT)

    fire('pointerout', PRESS_CLIENT, { pointerId: POINTER_ID + 1 })

    expect(setPointerCapture).not.toHaveBeenCalled()
  })

  it('captures nothing for a pointer that leaves with no press down', () => {
    const { fire, setPointerCapture } = mountSurface()

    fire('pointerout', PRESS_CLIENT)

    expect(setPointerCapture).not.toHaveBeenCalled()
  })
})

describe('a drag that the browser takes away', () => {
  it('ends with one cancel on a pointer cancel, and releases the pointer', () => {
    const { fire, onInput, releasePointerCapture } = mountSurface()
    fire('pointerdown', PRESS_CLIENT)
    fire('pointermove', pastMouseThreshold())

    fire('pointercancel', pastMouseThreshold())
    fire('pointerup', pastMouseThreshold())

    const types = onInput.mock.calls.map(([input]) => input.type)
    expect(types).toEqual(['press', 'drag', 'cancel'])
    expect(onInput).toHaveBeenLastCalledWith({ type: 'cancel', cause: 'pointer-cancel' })
    expect(releasePointerCapture).toHaveBeenCalledWith(POINTER_ID)
  })

  it('ends with one cancel on a lost capture, and a later move is only a move', () => {
    const { fire, onInput } = mountSurface()
    fire('pointerdown', PRESS_CLIENT)
    fire('pointermove', pastMouseThreshold())

    fire('lostpointercapture', pastMouseThreshold())
    fire('pointermove', pastMouseThreshold(40))

    const types = onInput.mock.calls.map(([input]) => input.type)
    expect(types).toEqual(['press', 'drag', 'cancel', 'move'])
  })

  it('does not cancel anything for the lost capture that follows its own release', () => {
    const { fire, onInput } = mountSurface()
    fire('pointerdown', PRESS_CLIENT)
    fire('pointermove', pastMouseThreshold())
    fire('pointerup', pastMouseThreshold())

    fire('lostpointercapture', pastMouseThreshold())

    const types = onInput.mock.calls.map(([input]) => input.type)
    expect(types).toEqual(['press', 'drag', 'release'])
  })
})

describe('a second pointer while a press is down', () => {
  it('neither moves, releases, nor cancels the press of the first pointer', () => {
    const { fire, onInput } = mountSurface()
    const other = { pointerId: POINTER_ID + 1 }
    fire('pointerdown', PRESS_CLIENT)

    fire('pointerdown', { x: 300, y: 200 }, other)
    fire('pointermove', { x: 350, y: 250 }, other)
    fire('pointerup', { x: 350, y: 250 }, other)
    fire('pointercancel', { x: 350, y: 250 }, other)
    fire('pointerup', PRESS_CLIENT)

    expect(onInput.mock.calls.map(([input]) => input)).toEqual([
      { type: 'press', at: planPointOfClient(PRESS_CLIENT) },
      { type: 'release', at: planPointOfClient(PRESS_CLIENT), dragged: false },
    ])
  })
})
